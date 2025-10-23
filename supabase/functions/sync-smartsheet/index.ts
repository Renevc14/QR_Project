// Supabase Edge Function: Sincronización bidireccional con Smartsheet
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SMARTSHEET_API_URL = 'https://api.smartsheet.com/2.0';

interface SyncRequest {
  action: 'pull' | 'push' | 'push_single';
  event_id?: string;
  guest_id?: string;
}

// Función helper para buscar columnas de forma flexible
function findColumn(columns: any[], possibleNames: string[]): any {
  for (const name of possibleNames) {
    const col = columns.find((c: any) => c.title?.toLowerCase() === name.toLowerCase());
    if (col) return col;
  }
  return null;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const smartsheetApiKey = Deno.env.get('SMARTSHEET_API_KEY');
    const sheetId = Deno.env.get('SMARTSHEET_SHEET_ID');

    if (!smartsheetApiKey || !sheetId) {
      throw new Error('Smartsheet credentials not configured');
    }

    const { action, event_id, guest_id }: SyncRequest = await req.json();

    let pulled = 0;
    let pushed = 0;
    const errors: string[] = [];

    // === PULL: Traer invitados desde Smartsheet ===
    if (action === 'pull') {
      try {
        console.log('Starting PULL from Smartsheet...');
        console.log('Sheet ID:', sheetId);

        // Obtener datos del sheet
        const sheetResponse = await fetch(
          `${SMARTSHEET_API_URL}/sheets/${sheetId}`,
          {
            headers: {
              'Authorization': `Bearer ${smartsheetApiKey}`,
              'Content-Type': 'application/json',
            },
          }
        );

        console.log('Smartsheet API response status:', sheetResponse.status);

        if (!sheetResponse.ok) {
          const errorText = await sheetResponse.text();
          console.error('Smartsheet API error:', errorText);
          throw new Error(`Smartsheet API error ${sheetResponse.status}: ${errorText}`);
        }

        const sheetData = await sheetResponse.json();
        console.log('Sheet name:', sheetData.name);
        console.log('Total columns:', sheetData.columns?.length);
        console.log('Column names:', sheetData.columns?.map((c: any) => c.title).join(', '));
        console.log('Total rows:', sheetData.rows?.length);

        // Identificar columnas de forma flexible
        const columns = sheetData.columns || [];
        const nameCol = findColumn(columns, ['Name', 'Nombre', 'name', 'nombre']);
        const emailCol = findColumn(columns, ['Email', 'E-mail', 'email', 'correo']);
        const qrCol = findColumn(columns, ['QR Code', 'QRCode', 'qr_code', 'QR', 'Código QR']);
        const checkedInCol = findColumn(columns, ['Checked In', 'CheckedIn', 'checked_in', 'Asistió']);

        console.log('Found columns:');
        console.log('- Name:', nameCol?.title || 'NOT FOUND');
        console.log('- Email:', emailCol?.title || 'NOT FOUND');
        console.log('- QR Code:', qrCol?.title || 'NOT FOUND');
        console.log('- Checked In:', checkedInCol?.title || 'NOT FOUND');

        if (!nameCol || !qrCol) {
          const availableCols = columns.map((c: any) => c.title).join(', ');
          throw new Error(
            `Required columns not found. Available columns: ${availableCols}. ` +
            `Looking for: Name (or Nombre) and QR Code (or Código QR)`
          );
        }

        // Obtener o crear evento por defecto
        let eventIdToUse = event_id;
        if (!eventIdToUse) {
          const { data: events } = await supabaseClient
            .from('events')
            .select('id')
            .limit(1);

          if (events && events.length > 0) {
            eventIdToUse = events[0].id;
          } else {
            // Crear evento por defecto
            const { data: newEvent } = await supabaseClient
              .from('events')
              .insert({
                name: 'Default Event',
                event_date: new Date().toISOString()
              })
              .select()
              .single();
            eventIdToUse = newEvent.id;
          }
        }

        console.log('Using event_id:', eventIdToUse);

        // Procesar filas
        const rows = sheetData.rows || [];
        console.log('Processing', rows.length, 'rows...');

        for (const row of rows) {
          try {
            const nameCell = row.cells?.find((c: any) => c.columnId === nameCol.id);
            const emailCell = row.cells?.find((c: any) => c.columnId === emailCol?.id);
            const qrCell = row.cells?.find((c: any) => c.columnId === qrCol.id);
            const checkedInCell = row.cells?.find((c: any) => c.columnId === checkedInCol?.id);

            const name = nameCell?.value || nameCell?.displayValue;
            const email = emailCell?.value || emailCell?.displayValue;
            let qrCode = qrCell?.value || qrCell?.displayValue;
            const checkedIn = checkedInCell?.value === true || checkedInCell?.value === 'true';

            console.log(`Row ${row.rowNumber}: name="${name}", qr="${qrCode}", email="${email}"`);

            // Skip si no tiene nombre
            if (!name) {
              console.log(`Skipping row ${row.rowNumber}: no name`);
              continue;
            }

            // Si no tiene QR, generar uno
            if (!qrCode) {
              qrCode = `QR-${Math.random().toString(36).substring(2, 15).toUpperCase()}`;
              console.log(`Generated QR for ${name}: ${qrCode}`);
            }

            // Upsert en Supabase
            const { error: upsertError } = await supabaseClient
              .from('guests')
              .upsert({
                event_id: eventIdToUse,
                name,
                email: email || null,
                qr_code: qrCode,
                checked_in: checkedIn,
                smartsheet_row_id: row.id.toString(),
                synced_at: new Date().toISOString()
              }, {
                onConflict: 'qr_code'
              });

            if (upsertError) {
              console.error(`Error upserting ${name}:`, upsertError);
              errors.push(`Error upserting ${name}: ${upsertError.message}`);
            } else {
              pulled++;
              console.log(`✓ Imported ${name}`);
            }
          } catch (rowError: any) {
            console.error('Error processing row:', rowError);
            errors.push(`Error processing row: ${rowError.message}`);
          }
        }

        console.log(`PULL completed: ${pulled} guests imported`);

        // Log de sincronización
        await supabaseClient.from('smartsheet_sync_log').insert({
          event_id: eventIdToUse,
          sync_type: 'pull',
          status: errors.length > 0 ? 'error' : 'success',
          records_affected: pulled,
          error_message: errors.length > 0 ? errors.join('; ') : null
        });

      } catch (pullError: any) {
        console.error('PULL error:', pullError);
        errors.push(`Pull error: ${pullError.message}`);
      }
    }

    // === PUSH: Actualizar Smartsheet con check-ins ===
    if (action === 'push' || action === 'push_single') {
      try {
        console.log('Starting PUSH to Smartsheet...');

        let guestsQuery = supabaseClient
          .from('guests')
          .select('*')
          .eq('checked_in', true)
          .not('smartsheet_row_id', 'is', null);

        if (action === 'push_single' && guest_id) {
          guestsQuery = guestsQuery.eq('id', guest_id);
        }

        const { data: guests, error: queryError } = await guestsQuery;

        if (queryError) throw queryError;

        console.log(`Found ${guests?.length || 0} guests to push`);

        if (guests && guests.length > 0) {
          // Obtener estructura del sheet para identificar columnas
          const sheetResponse = await fetch(
            `${SMARTSHEET_API_URL}/sheets/${sheetId}`,
            {
              headers: {
                'Authorization': `Bearer ${smartsheetApiKey}`,
              },
            }
          );

          const sheetData = await sheetResponse.json();
          const checkedInCol = findColumn(
            sheetData.columns,
            ['Checked In', 'CheckedIn', 'checked_in', 'Asistió']
          );

          if (!checkedInCol) {
            throw new Error('Checked In column not found in Smartsheet');
          }

          console.log('Checked In column ID:', checkedInCol.id);

          // Actualizar filas
          const rowUpdates = guests.map(guest => ({
            id: parseInt(guest.smartsheet_row_id),
            cells: [
              {
                columnId: checkedInCol.id,
                value: true
              }
            ]
          }));

          const updateResponse = await fetch(
            `${SMARTSHEET_API_URL}/sheets/${sheetId}/rows`,
            {
              method: 'PUT',
              headers: {
                'Authorization': `Bearer ${smartsheetApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(rowUpdates)
            }
          );

          if (!updateResponse.ok) {
            const errorText = await updateResponse.text();
            throw new Error(`Failed to update Smartsheet: ${updateResponse.statusText} - ${errorText}`);
          }

          pushed = guests.length;
          console.log(`✓ Pushed ${pushed} updates to Smartsheet`);

          // Actualizar synced_at en Supabase
          for (const guest of guests) {
            await supabaseClient
              .from('guests')
              .update({ synced_at: new Date().toISOString() })
              .eq('id', guest.id);
          }

          // Log
          await supabaseClient.from('smartsheet_sync_log').insert({
            event_id: guests[0].event_id,
            sync_type: 'push',
            status: 'success',
            records_affected: pushed
          });
        }
      } catch (pushError: any) {
        console.error('PUSH error:', pushError);
        errors.push(`Push error: ${pushError.message}`);
      }
    }

    // Preparar respuesta con datos de debug
    const response: any = {
      success: errors.length === 0,
      pulled,
      pushed,
      errors
    };

    // Si fue pull, agregar info de debug de Smartsheet
    if (action === 'pull') {
      try {
        const debugResponse = await fetch(
          `${SMARTSHEET_API_URL}/sheets/${sheetId}`,
          {
            headers: {
              'Authorization': `Bearer ${smartsheetApiKey}`,
              'Content-Type': 'application/json',
            },
          }
        );

        if (debugResponse.ok) {
          const debugData = await debugResponse.json();
          response.smartsheet_debug = {
            sheet_name: debugData.name,
            total_columns: debugData.columns?.length || 0,
            column_names: debugData.columns?.map((c: any) => c.title) || [],
            total_rows: debugData.rows?.length || 0,
            first_3_rows: debugData.rows?.slice(0, 3).map((row: any) => ({
              row_number: row.rowNumber,
              row_id: row.id,
              cells_data: row.cells?.map((cell: any) => ({
                column_id: cell.columnId,
                value: cell.value,
                display_value: cell.displayValue
              }))
            })) || []
          };
        } else {
          const errorText = await debugResponse.text();
          response.smartsheet_debug = {
            error: `API returned ${debugResponse.status}: ${errorText}`
          };
        }
      } catch (debugError: any) {
        response.smartsheet_debug = {
          error: `Debug fetch failed: ${debugError.message}`
        };
      }
    }

    return new Response(
      JSON.stringify(response, null, 2),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Sync error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        pulled: 0,
        pushed: 0,
        errors: [error.message]
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
