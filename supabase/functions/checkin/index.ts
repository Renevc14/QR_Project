// Supabase Edge Function:: Check-in Guest by QR Code
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface CheckInRequest {
  qr_code: string;
  event_id?: string;
  document_number?: string; // Optional: for validation if provided
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { qr_code, event_id, document_number }: CheckInRequest = await req.json();

    if (!qr_code) {
      return new Response(
        JSON.stringify({ success: false, message: 'QR code is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Buscar invitado por QR code
      let query = supabaseClient
        .from('guests')
        .select('*')
        .eq('qr_code', qr_code);

      if (event_id) {
        query = query.eq('event_id', event_id);
      }

      const { data: guest, error: findError } = await query.single();

    if (findError || !guest) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Guest not found with this QR code'
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validación opcional de document_number
    let documentValidationWarning: string | null = null;
    if (document_number && guest.document_number) {
      if (document_number.trim() !== guest.document_number.trim()) {
        documentValidationWarning = `Warning: Document number mismatch. Scanned: "${document_number}", Expected: "${guest.document_number}"`;
        console.warn(documentValidationWarning);
      }
    }

    // Verificar si ya hizo check-in
    if (guest.checked_in) {
      return new Response(
        JSON.stringify({
          success: false,
          guest,
          message: `${guest.name} already checked in at ${guest.checked_in_at}`
        }),
        { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Realizar check-in
    const { data: updatedGuest, error: updateError } = await supabaseClient
      .from('guests')
      .update({
        checked_in: true,
        checked_in_at: new Date().toISOString()
      })
      .eq('id', guest.id)
      .select()
      .single();

    if (updateError) {
      throw updateError;
    }

    // Sincronizar con Smartsheet (llamar a función de sync)
    try {
      await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/sync-smartsheet`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`
        },
        body: JSON.stringify({
          action: 'push_single',
          guest_id: updatedGuest.id
        })
      });
    } catch (syncError) {
      console.error('Smartsheet sync error:', syncError);
      // No fallar el check-in si falla la sincronización
    }

    const response: any = {
      success: true,
      guest: updatedGuest,
      message: `Welcome ${updatedGuest.name}! Check-in successful`
    };

    if (documentValidationWarning) {
      response.warning = documentValidationWarning;
    }

    return new Response(
      JSON.stringify(response),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Check-in error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: error.message || 'Internal server error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
