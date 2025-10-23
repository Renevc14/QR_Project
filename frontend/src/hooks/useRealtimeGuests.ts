import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Guest } from '@/lib/types';

export function useRealtimeGuests(eventId?: string) {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Charge initial guests list
    const fetchGuests = async () => {
      try {
        let query = supabase
          .from('guests')
          .select('*')
          .order('created_at', { ascending: false });

        if (eventId) {
          query = query.eq('event_id', eventId);
        }

        const { data, error } = await query;

        if (error) throw error;
        setGuests(data || []);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchGuests();

    // Suscribirse a cambios en tiempo real
    const channel = supabase
      .channel('guests_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'guests',
          filter: eventId ? `event_id=eq.${eventId}` : undefined,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setGuests((current) => [payload.new as Guest, ...current]);
          } else if (payload.eventType === 'UPDATE') {
            setGuests((current) =>
              current.map((guest) =>
                guest.id === payload.new.id ? (payload.new as Guest) : guest
              )
            );
          } else if (payload.eventType === 'DELETE') {
            setGuests((current) =>
              current.filter((guest) => guest.id !== payload.old.id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId]);

  return { guests, loading, error };
}
