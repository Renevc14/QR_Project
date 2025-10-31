// Supabase Edge Function: Generar códigos QR para invitados
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface GenerateQRRequest {
  event_id: string;
  guests: Array<{
    name: string;
    email?: string;
    document_number: string;
  }>;
}

// Función para generar código único
function generateUniqueCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = 'QR-';
  for (let i = 0; i < 12; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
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

    const { event_id, guests }: GenerateQRRequest = await req.json();

    if (!event_id || !guests || guests.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'event_id and guests array are required'
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verificar que el evento existe
    const { data: event, error: eventError } = await supabaseClient
      .from('events')
      .select('id')
      .eq('id', event_id)
      .single();

    if (eventError || !event) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Event not found'
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const createdGuests = [];
    const errors = [];

    // Crear invitados con códigos QR únicos
    for (const guest of guests) {
      try {
        // Validar que document_number está presente
        if (!guest.document_number || guest.document_number.trim() === '') {
          errors.push(`Error creating ${guest.name}: document_number is required`);
          continue;
        }

        // Verificar si ya existe un invitado con el mismo document_number en este evento
        const { data: existingGuest, error: checkError } = await supabaseClient
          .from('guests')
          .select('id, name')
          .eq('event_id', event_id)
          .eq('document_number', guest.document_number.trim())
          .single();

        if (checkError === null && existingGuest) {
          // Ya existe un invitado con este documento
          errors.push(`Error creating ${guest.name}: document number "${guest.document_number}" already exists (matches "${existingGuest.name}")`);
          continue;
        }

        const qrCode = generateUniqueCode();

        const { data: newGuest, error: insertError } = await supabaseClient
          .from('guests')
          .insert({
            event_id,
            name: guest.name,
            email: guest.email,
            document_number: guest.document_number.trim(),
            qr_code: qrCode,
            checked_in: false
          })
          .select()
          .single();

        if (insertError) {
          errors.push(`Error creating ${guest.name}: ${insertError.message}`);
        } else {
          createdGuests.push(newGuest);
        }
      } catch (error) {
        errors.push(`Error processing ${guest.name}: ${error.message}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: errors.length === 0,
        created: createdGuests.length,
        guests: createdGuests,
        errors
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Generate QR error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: error.message || 'Internal server error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
