'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import StatsPanel from '@/components/StatsPanel';
import GuestList from '@/components/GuestList';
import { useRealtimeGuests } from '@/hooks/useRealtimeGuests';
import { useStats } from '@/hooks/useStats';
import { supabase } from '@/lib/supabase';
import { Event } from '@/lib/types';

export default function Dashboard() {
  const [selectedEvent, setSelectedEvent] = useState<string | undefined>();
  const [events, setEvents] = useState<Event[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const { guests, loading, error } = useRealtimeGuests(selectedEvent);
  const stats = useStats(guests);

  // Cargar eventos
  useEffect(() => {
    const fetchEvents = async () => {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .order('event_date', { ascending: false });

      if (data) {
        setEvents(data);
        if (data.length > 0 && !selectedEvent) {
          setSelectedEvent(data[0].id);
        }
      }
    };

    fetchEvents();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage(null);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/sync-smartsheet`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            action: 'pull',
            event_id: selectedEvent,
          }),
        }
      );

      const data = await response.json();

      if (data.success) {
        setSyncMessage(
          `✓ Sincronización exitosa: ${data.pulled} invitados importados, ${data.pushed} actualizados`
        );
      } else {
        setSyncMessage(`✗ Error: ${data.errors.join(', ')}`);
      }
    } catch (err: any) {
      setSyncMessage(`✗ Error de conexión: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="glass-effect border-b border-gray-800/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-white via-blue-100 to-purple-200 bg-clip-text text-transparent mb-2">
                Control de Accesos
              </h1>
              <p className="text-sm text-gray-400">Sistema de check-in en tiempo real</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/scanner"
                className="group relative inline-flex items-center gap-2 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-600 text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 hover:scale-[1.02]"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
                Escanear QR
              </Link>
              <button
                onClick={handleSync}
                disabled={syncing}
                className="group relative inline-flex items-center gap-2 glass-effect hover:bg-gray-800/60 text-gray-100 font-semibold py-3 px-6 rounded-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02]"
              >
                <svg className={`w-5 h-5 ${syncing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {syncing ? 'Sincronizando...' : 'Sincronizar'}
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Event Selector */}
        {events.length > 0 && (
          <div className="mb-6 glass-effect rounded-xl p-4">
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Evento Seleccionado
            </label>
            <select
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value)}
              className="block w-full md:w-96 px-4 py-3 bg-gray-800/50 border border-gray-700/50 rounded-xl text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
            >
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name} - {new Date(event.event_date).toLocaleDateString('es-ES')}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Sync Message */}
        {syncMessage && (
          <div
            className={`mb-6 p-4 rounded-xl border ${
              syncMessage.startsWith('✓')
                ? 'bg-green-500/10 text-green-300 border-green-500/30'
                : 'bg-red-500/10 text-red-300 border-red-500/30'
            }`}
          >
            <div className="flex items-center gap-3">
              {syncMessage.startsWith('✓') ? (
                <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              )}
              <span className="font-medium">{syncMessage}</span>
            </div>
          </div>
        )}

        {/* Stats Panel */}
        <StatsPanel stats={stats} />

        {/* Loading/Error States */}
        {loading && (
          <div className="glass-effect rounded-2xl p-12">
            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-gray-700 border-t-blue-500 rounded-full animate-spin"></div>
                <div className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-purple-500 rounded-full animate-spin" style={{ animationDuration: '1.5s' }}></div>
              </div>
              <p className="text-gray-400 font-medium">Cargando invitados...</p>
            </div>
          </div>
        )}

        {error && (
          <div className="glass-effect border-red-500/30 rounded-2xl p-4">
            <div className="flex items-center gap-3 text-red-300">
              <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <span className="font-medium">Error: {error}</span>
            </div>
          </div>
        )}

        {/* Guest List */}
        {!loading && !error && <GuestList guests={guests} />}
      </main>
    </div>
  );
}
