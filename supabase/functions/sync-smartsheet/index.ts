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
        const documentCol = findColumn(columns, ['Carnet', 'DNI', 'Document', 'Documento', 'ID', 'document_number']);
        const checkedInCol = findColumn(columns, ['Checked In', 'CheckedIn', 'checked_in', 'Asistió']);
        const checkedInAtCol = findColumn(columns, ['Checked In At', 'CheckedInAt', 'checked_in_at', 'Hora Checkin']);

        console.log('Found columns:');
        console.log('- Name:', nameCol?.title || 'NOT FOUND');
        console.log('- Email:', emailCol?.title || 'NOT FOUND');
        console.log('- Document Number:', documentCol?.title || 'NOT FOUND (optional)');
        console.log('- Checked In:', checkedInCol?.title || 'NOT FOUND');
        console.log('- Checked In At:', checkedInAtCol?.title || 'NOT FOUND (optional)');

        if (!nameCol) {
          const availableCols = columns.map((c: any) => c.title).join(', ');
          throw new Error(
            `Required columns not found. Available columns: ${availableCols}. ` +
            `Looking for: Name (or Nombre)`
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

        // Función helper para generar código único
        function generateUniqueCode(): string {
          const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
          let result = 'QR-';
          for (let i = 0; i < 12; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
          }
          return result;
        }

        for (const row of rows) {
          try {
            const nameCell = row.cells?.find((c: any) => c.columnId === nameCol.id);
            const emailCell = row.cells?.find((c: any) => c.columnId === emailCol?.id);
            const documentCell = row.cells?.find((c: any) => c.columnId === documentCol?.id);
            const checkedInCell = row.cells?.find((c: any) => c.columnId === checkedInCol?.id);
            const checkedInAtCell = row.cells?.find((c: any) => c.columnId === checkedInAtCol?.id);

            const name = nameCell?.value || nameCell?.displayValue;
            const email = emailCell?.value || emailCell?.displayValue;
            const documentNumber = documentCell?.value || documentCell?.displayValue;
            const checkedIn = checkedInCell?.value === true || checkedInCell?.value === 'true';
            const checkedInAt = checkedInAtCell?.value || checkedInAtCell?.displayValue;

            console.log(`Row ${row.rowNumber}: name="${name}", document="${documentNumber}", email="${email}", checked_in="${checkedIn}"`);

            // Skip si no tiene nombre
            if (!name) {
              console.log(`Skipping row ${row.rowNumber}: no name`);
              continue;
            }

            // Skip si no tiene document_number (es requerido para validación de duplicados)
            if (!documentNumber) {
              console.log(`Skipping row ${row.rowNumber}: no document number`);
              errors.push(`Row ${row.rowNumber}: document number is required for duplicate prevention`);
              continue;
            }

            // Verificar si el documento_number ya existe en otro invitado del evento
            // (permite actualizar el mismo invitado si tiene el mismo smartsheet_row_id)
            const { data: existingGuest, error: checkError } = await supabaseClient
              .from('guests')
              .select('id, qr_code, smartsheet_row_id, name')
              .eq('event_id', eventIdToUse)
              .eq('document_number', documentNumber?.toString() || '')
              .maybeSingle();

            if (checkError && checkError.code !== 'PGRST116') {
              // PGRST116 es "no rows returned" - es normal
              console.error(`Error checking document duplicate:`, checkError);
              errors.push(`Row ${row.rowNumber} (${name}): Error checking document: ${checkError.message}`);
              continue;
            }

            // Si existe un guest con este documento_number pero es DIFERENTE smartsheet_row_id, saltar
            if (existingGuest && existingGuest.smartsheet_row_id !== row.id.toString()) {
              console.log(`Skipping row ${row.rowNumber} (${name}): document "${documentNumber}" already exists for ${existingGuest.name}`);
              errors.push(`Row ${row.rowNumber}: Document "${documentNumber}" already exists (belongs to "${existingGuest.name}")`);
              continue;
            }

            // Generar código QR único
            const qrCode = generateUniqueCode();
            console.log(`Generated QR for ${name}: ${qrCode}`);

            // Buscar por smartsheet_row_id para obtener QR existente
            const { data: guestByRowId, error: rowIdError } = await supabaseClient
              .from('guests')
              .select('id, qr_code')
              .eq('smartsheet_row_id', row.id.toString())
              .maybeSingle();

            let upsertPayload: any = {
              event_id: eventIdToUse,
              name,
              email: email || null,
              document_number: documentNumber?.toString() || null,
              checked_in: checkedIn,
              smartsheet_row_id: row.id.toString(),
              synced_at: new Date().toISOString()
            };

            // Si ya existe este smartsheet_row_id, usar su QR code; si no, usar el nuevo generado
            if (guestByRowId) {
              upsertPayload.qr_code = guestByRowId.qr_code;
              console.log(`Guest already exists, keeping QR: ${guestByRowId.qr_code}`);
            } else {
              upsertPayload.qr_code = qrCode;
            }

            // Si tiene timestamp de check-in, agregarlo
            if (checkedInAt) {
              upsertPayload.checked_in_at = checkedInAt;
            }

            const { error: upsertError } = await supabaseClient
              .from('guests')
              .upsert(upsertPayload, {
                onConflict: 'smartsheet_row_id'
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
          const checkedInAtCol = findColumn(
            sheetData.columns,
            ['Checked In At', 'CheckedInAt', 'checked_in_at', 'Hora Checkin']
          );

          if (!checkedInCol) {
            throw new Error('Checked In column not found in Smartsheet');
          }

          console.log('Checked In column ID:', checkedInCol.id);
          console.log('Checked In At column ID:', checkedInAtCol?.id || 'NOT FOUND (optional)');

          // Actualizar filas con Checked In = true y timestamp
          const rowUpdates = guests.map(guest => {
            const cells: any[] = [
              {
                columnId: checkedInCol.id,
                value: true
              }
            ];

            // Agregar timestamp de check-in si la columna existe
            if (checkedInAtCol && guest.checked_in_at) {
              cells.push({
                columnId: checkedInAtCol.id,
                value: guest.checked_in_at
              });
            }

            return {
              id: parseInt(guest.smartsheet_row_id),
              cells
            };
          });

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
