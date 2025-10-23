'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Event } from '@/lib/types';

export default function AdminPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<string>('');
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guests, setGuests] = useState<Array<{ name: string; email: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    const { data } = await supabase.from('events').select('*').order('event_date', { ascending: false });
    if (data) {
      setEvents(data);
      if (data.length > 0) setSelectedEvent(data[0].id);
    }
  };

  const addGuest = () => {
    if (!guestName.trim()) return;
    setGuests([...guests, { name: guestName, email: guestEmail }]);
    setGuestName('');
    setGuestEmail('');
  };

  const removeGuest = (index: number) => {
    setGuests(guests.filter((_, i) => i !== index));
  };

  const generateQRs = async () => {
    if (guests.length === 0 || !selectedEvent) return;

    setLoading(true);
    setMessage(null);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/generate-qr`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            event_id: selectedEvent,
            guests,
          }),
        }
      );

      const data = await response.json();

      if (data.success) {
        setMessage({
          type: 'success',
          text: `✓ ${data.created} invitados creados con códigos QR únicos`,
        });
        setGuests([]);
      } else {
        setMessage({
          type: 'error',
          text: `Error: ${data.errors.join(', ')}`,
        });
      }
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: `Error de conexión: ${err.message}`,
      });
    } finally {
      setLoading(false);
    }
  };

  const createEvent = async () => {
    const name = prompt('Nombre del evento:');
    if (!name) return;

    const date = prompt('Fecha del evento (YYYY-MM-DD):');
    if (!date) return;

    const location = prompt('Ubicación (opcional):');

    const { data, error } = await supabase
      .from('events')
      .insert({
        name,
        event_date: new Date(date).toISOString(),
        location: location || null,
      })
      .select()
      .single();

    if (error) {
      setMessage({ type: 'error', text: `Error: ${error.message}` });
    } else {
      setMessage({ type: 'success', text: `Evento "${name}" creado exitosamente` });
      fetchEvents();
      setSelectedEvent(data.id);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Panel de Administración</h1>
              <p className="text-sm text-gray-600 mt-1">Gestiona eventos e invitados</p>
            </div>
            <Link
              href="/"
              className="bg-gray-600 hover:bg-gray-700 text-white font-semibold py-2 px-6 rounded-lg transition"
            >
              ← Volver al Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Message */}
        {message && (
          <div
            className={`mb-6 p-4 rounded-lg ${
              message.type === 'success'
                ? 'bg-green-100 text-green-800 border border-green-300'
                : 'bg-red-100 text-red-800 border border-red-300'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Event Management */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-gray-800">Gestión de Eventos</h2>
            <button
              onClick={createEvent}
              className="bg-primary-600 hover:bg-primary-700 text-white font-semibold py-2 px-4 rounded-lg transition"
            >
              + Crear Evento
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Evento Activo
            </label>
            <select
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value)}
              className="block w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name} - {new Date(event.event_date).toLocaleDateString('es-ES')}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Guest Management */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Generar Invitados con QR</h2>

          {/* Add Guest Form */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <input
              type="text"
              placeholder="Nombre completo"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              onKeyPress={(e) => e.key === 'Enter' && addGuest()}
            />
            <input
              type="email"
              placeholder="Email (opcional)"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              onKeyPress={(e) => e.key === 'Enter' && addGuest()}
            />
            <button
              onClick={addGuest}
              className="bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded-lg transition"
            >
              + Agregar
            </button>
          </div>

          {/* Guest List */}
          {guests.length > 0 && (
            <div className="mb-6">
              <h3 className="text-lg font-semibold mb-3">Invitados a Crear ({guests.length})</h3>
              <div className="space-y-2">
                {guests.map((guest, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center bg-gray-50 p-3 rounded-lg"
                  >
                    <div>
                      <p className="font-medium">{guest.name}</p>
                      {guest.email && <p className="text-sm text-gray-600">{guest.email}</p>}
                    </div>
                    <button
                      onClick={() => removeGuest(index)}
                      className="text-red-600 hover:text-red-800 font-semibold"
                    >
                      Eliminar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Generate Button */}
          <button
            onClick={generateQRs}
            disabled={loading || guests.length === 0 || !selectedEvent}
            className="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white font-bold py-3 px-6 rounded-lg transition"
          >
            {loading ? 'Generando...' : `Generar ${guests.length} Códigos QR`}
          </button>
        </div>
      </main>
    </div>
  );
}
