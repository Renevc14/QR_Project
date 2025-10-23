// Edge Function de Debug para Smartsheet
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SMARTSHEET_API_URL = 'https://api.smartsheet.com/2.0';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const smartsheetApiKey = Deno.env.get('SMARTSHEET_API_KEY');
    const sheetId = Deno.env.get('SMARTSHEET_SHEET_ID');

    const debug = {
      step1_env_vars: {
        api_key_exists: !!smartsheetApiKey,
        api_key_length: smartsheetApiKey?.length || 0,
        sheet_id: sheetId,
        sheet_id_exists: !!sheetId,
      },
      step2_api_call: null as any,
      step3_columns: null as any,
      step4_rows: null as any,
      errors: [] as string[],
    };

    if (!smartsheetApiKey || !sheetId) {
      debug.errors.push('Missing SMARTSHEET_API_KEY or SMARTSHEET_SHEET_ID');
      return new Response(JSON.stringify(debug), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Test API call
    const sheetResponse = await fetch(
      `${SMARTSHEET_API_URL}/sheets/${sheetId}`,
      {
        headers: {
          'Authorization': `Bearer ${smartsheetApiKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    debug.step2_api_call = {
      status: sheetResponse.status,
      statusText: sheetResponse.statusText,
      ok: sheetResponse.ok,
    };

    if (!sheetResponse.ok) {
      const errorText = await sheetResponse.text();
      debug.errors.push(`API Error: ${errorText}`);
      return new Response(JSON.stringify(debug), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const sheetData = await sheetResponse.json();

    // Check columns
    debug.step3_columns = {
      total_columns: sheetData.columns?.length || 0,
      column_names: sheetData.columns?.map((c: any) => c.title) || [],
      name_found: sheetData.columns?.find((c: any) => c.title === 'Name') ? 'YES' : 'NO',
      email_found: sheetData.columns?.find((c: any) => c.title === 'Email') ? 'YES' : 'NO',
      qr_found: sheetData.columns?.find((c: any) => c.title === 'QR Code') ? 'YES' : 'NO',
      checked_in_found: sheetData.columns?.find((c: any) => c.title === 'Checked In') ? 'YES' : 'NO',
    };

    // Check rows
    debug.step4_rows = {
      total_rows: sheetData.rows?.length || 0,
      first_5_rows: sheetData.rows?.slice(0, 5).map((row: any) => {
        const cells = row.cells || [];
        return {
          row_id: row.id,
          cells: cells.map((cell: any) => ({
            columnId: cell.columnId,
            value: cell.value,
            displayValue: cell.displayValue,
          })),
        };
      }) || [],
    };

    return new Response(JSON.stringify(debug, null, 2), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    return new Response(
      JSON.stringify({
        error: error.message,
        stack: error.stack,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
