'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Event } from '@/lib/types';
import { useRealtimeGuests } from '@/hooks/useRealtimeGuests';
import { downloadPDF, downloadZIP, downloadCSV } from '@/lib/exportService';

export default function AdminPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<string>('');
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestDocumentNumber, setGuestDocumentNumber] = useState('');
  const [guests, setGuests] = useState<Array<{ name: string; email: string; document_number: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Fetch created guests for selected event
  const { guests: createdGuests, loading: guestsLoading } = useRealtimeGuests(selectedEvent);
  const [exportLoading, setExportLoading] = useState<'pdf' | 'zip' | 'csv' | null>(null);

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
    if (!guestName.trim() || !guestDocumentNumber.trim()) {
      setMessage({
        type: 'error',
        text: 'Name and document number are required'
      });
      return;
    }
    setGuests([...guests, { name: guestName, email: guestEmail, document_number: guestDocumentNumber }]);
    setGuestName('');
    setGuestEmail('');
    setGuestDocumentNumber('');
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
          text: `${data.created} guests created with unique QR codes`,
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
        text: `Connection error: ${err.message}`,
      });
    } finally {
      setLoading(false);
    }
  };

  const createEvent = async () => {
    const name = prompt('Event name:');
    if (!name) return;

    const date = prompt('Event date (YYYY-MM-DD):');
    if (!date) return;

    const location = prompt('Location (optional):');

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
      setMessage({ type: 'success', text: `Event "${name}" created successfully` });
      fetchEvents();
      setSelectedEvent(data.id);
    }
  };

  const handleDownloadPDF = async () => {
    if (!selectedEvent || createdGuests.length === 0) return;
    setExportLoading('pdf');
    try {
      await downloadPDF({
        eventId: selectedEvent,
        qrCodes: createdGuests.map(g => g.qr_code),
        title: `QR Codes - ${events.find(e => e.id === selectedEvent)?.name || 'Event'}`
      });
      setMessage({ type: 'success', text: 'PDF downloaded successfully' });
    } catch (error) {
      setMessage({
        type: 'error',
        text: `Error downloading PDF: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    } finally {
      setExportLoading(null);
    }
  };

  const handleDownloadZIP = async () => {
    if (!selectedEvent || createdGuests.length === 0) return;
    setExportLoading('zip');
    try {
      await downloadZIP({
        eventId: selectedEvent,
        qrCodes: createdGuests.map(g => g.qr_code)
      });
      setMessage({ type: 'success', text: 'ZIP downloaded successfully' });
    } catch (error) {
      setMessage({
        type: 'error',
        text: `Error downloading ZIP: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    } finally {
      setExportLoading(null);
    }
  };

  const handleDownloadCSV = async () => {
    if (!selectedEvent) return;
    setExportLoading('csv');
    try {
      await downloadCSV({
        eventId: selectedEvent,
        qrCodes: createdGuests.map(g => g.qr_code)
      });
      setMessage({ type: 'success', text: 'CSV downloaded successfully' });
    } catch (error) {
      setMessage({
        type: 'error',
        text: `Error downloading CSV: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    } finally {
      setExportLoading(null);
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
                Admin Panel
              </h1>
              <p className="text-sm text-gray-400">Manage events and guests with QR codes</p>
            </div>
            <Link
              href="/"
              className="group relative inline-flex items-center gap-2 glass-effect hover:bg-gray-800/60 text-gray-100 font-semibold py-3 px-6 rounded-xl transition-all duration-200 hover:scale-[1.02]"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Message */}
        {message && (
          <div
            className={`mb-6 p-4 rounded-xl border ${
              message.type === 'success'
                ? 'bg-green-500/10 text-green-300 border-green-500/30'
                : 'bg-red-500/10 text-red-300 border-red-500/30'
            }`}
          >
            <div className="flex items-center gap-3">
              {message.type === 'success' ? (
                <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              )}
              <span className="font-medium">{message.text}</span>
            </div>
          </div>
        )}

        {/* Event Management */}
        <div className="glass-effect rounded-xl p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-gray-100">Event Management</h2>
            <button
              onClick={createEvent}
              className="group relative inline-flex items-center gap-2 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-600 text-white font-semibold py-2 px-4 rounded-xl transition-all duration-200 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 hover:scale-[1.02]"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Event
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Active Event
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
        </div>

        {/* Guest Management */}
        <div className="glass-effect rounded-xl p-6 mb-6">
          <h2 className="text-xl font-bold text-gray-100 mb-4">Generate Guests with QR Codes</h2>

          {/* Add Guest Form */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <input
              type="text"
              placeholder="Full name"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="px-4 py-3 bg-gray-800/50 border border-gray-700/50 rounded-xl text-gray-100 placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
              onKeyPress={(e) => e.key === 'Enter' && addGuest()}
            />
            <input
              type="text"
              placeholder="Document/ID"
              value={guestDocumentNumber}
              onChange={(e) => setGuestDocumentNumber(e.target.value)}
              className="px-4 py-3 bg-gray-800/50 border border-gray-700/50 rounded-xl text-gray-100 placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
              onKeyPress={(e) => e.key === 'Enter' && addGuest()}
            />
            <input
              type="email"
              placeholder="Email (optional)"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              className="px-4 py-3 bg-gray-800/50 border border-gray-700/50 rounded-xl text-gray-100 placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
              onKeyPress={(e) => e.key === 'Enter' && addGuest()}
            />
            <button
              onClick={addGuest}
              className="bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-600 text-white font-semibold py-3 rounded-xl transition-all duration-200 shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 hover:scale-[1.02] flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add
            </button>
          </div>

          {/* Guest List to Create */}
          {guests.length > 0 && (
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-gray-200 mb-3">Guests to Create ({guests.length})</h3>
              <div className="space-y-2">
                {guests.map((guest, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center bg-gray-800/30 p-3 rounded-lg border border-gray-700/30"
                  >
                    <div>
                      <p className="font-medium text-gray-100">{guest.name}</p>
                      <p className="text-sm text-gray-400">Document: {guest.document_number}</p>
                      {guest.email && <p className="text-sm text-gray-400">{guest.email}</p>}
                    </div>
                    <button
                      onClick={() => removeGuest(index)}
                      className="text-red-400 hover:text-red-300 font-semibold transition"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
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
            className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-bold py-3 px-6 rounded-xl transition-all duration-200 shadow-lg shadow-purple-500/20 hover:shadow-purple-500/40 hover:scale-[1.02]"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Generating...
              </span>
            ) : (
              `Generate ${guests.length} QR Codes`
            )}
          </button>
        </div>

        {/* Created Guests Section */}
        {createdGuests.length > 0 && (
          <div className="glass-effect rounded-xl p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-100">
                Created Guests ({createdGuests.length})
              </h2>
              {guestsLoading && (
                <span className="text-sm text-gray-400 flex items-center gap-2">
                  <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Updating...
                </span>
              )}
            </div>

            {/* Download Buttons */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
              <button
                onClick={handleDownloadPDF}
                disabled={exportLoading === 'pdf' || createdGuests.length === 0}
                className="group relative inline-flex items-center justify-center gap-2 bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 shadow-lg shadow-red-500/20 hover:shadow-red-500/40 hover:scale-[1.02]"
              >
                {exportLoading === 'pdf' ? (
                  <>
                    <svg className="w-5 h-5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Downloading...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                    Download PDF
                  </>
                )}
              </button>
              <button
                onClick={handleDownloadZIP}
                disabled={exportLoading === 'zip' || createdGuests.length === 0}
                className="group relative inline-flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-600 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 hover:scale-[1.02]"
              >
                {exportLoading === 'zip' ? (
                  <>
                    <svg className="w-5 h-5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Downloading...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Download ZIP
                  </>
                )}
              </button>
              <button
                onClick={handleDownloadCSV}
                disabled={exportLoading === 'csv'}
                className="group relative inline-flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-600 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 hover:scale-[1.02]"
              >
                {exportLoading === 'csv' ? (
                  <>
                    <svg className="w-5 h-5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Downloading...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Download CSV
                  </>
                )}
              </button>
            </div>

            {/* Guest List Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-700/50">
                    <th className="text-left px-4 py-3 font-semibold text-gray-300">Name</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-300">Document</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-300">Email</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-300">QR Code</th>
                    <th className="text-center px-4 py-3 font-semibold text-gray-300">Status</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-300">Check-in Time</th>
                    <th className="text-center px-4 py-3 font-semibold text-gray-300">QR</th>
                  </tr>
                </thead>
                <tbody>
                  {createdGuests.map((guest) => (
                    <tr key={guest.id} className="border-b border-gray-700/30 hover:bg-gray-800/30 transition">
                      <td className="px-4 py-3 text-gray-100">{guest.name}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs font-mono">{guest.document_number || '-'}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{guest.email || '-'}</td>
                      <td className="px-4 py-3 text-gray-400 font-mono text-xs">{guest.qr_code}</td>
                      <td className="px-4 py-3 text-center">
                        {guest.checked_in ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-300 text-xs font-semibold px-3 py-1 rounded-lg border border-emerald-500/30">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                            Checked In
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-yellow-500/20 text-yellow-300 text-xs font-semibold px-3 py-1 rounded-lg border border-yellow-500/30">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm.707-10.707a1 1 0 00-1.414-1.414l-3 3a1 1 0 000 1.414l3 3a1 1 0 001.414-1.414L9.414 11H13a1 1 0 100-2H9.414l1.293-1.293z" clipRule="evenodd" />
                            </svg>
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-xs">
                        {guest.checked_in_at ? new Date(guest.checked_in_at).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' }) : '-'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <a
                          href={`http://localhost:8000/api/qr/${guest.qr_code}?format=png&size=200`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:text-blue-300 font-semibold transition inline-flex items-center gap-1"
                          title="View QR Code"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
