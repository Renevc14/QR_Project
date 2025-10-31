import { Guest } from '@/lib/types';

interface GuestListProps {
  guests: Guest[];
}

export default function GuestList({ guests }: GuestListProps) {
  const sortedGuests = [...guests].sort((a, b) => {
    // Primero los que hicieron check-in, ordenados por hora
    if (a.checked_in && !b.checked_in) return -1;
    if (!a.checked_in && b.checked_in) return 1;
    if (a.checked_in && b.checked_in) {
      return new Date(b.checked_in_at!).getTime() - new Date(a.checked_in_at!).getTime();
    }
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="glass-effect rounded-2xl overflow-hidden">
      <div className="px-6 py-5 border-b border-gray-800/50">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
            Guest List
          </h2>
          <div className="text-sm text-gray-400">
            {sortedGuests.length} {sortedGuests.length === 1 ? 'guest' : 'guests'}
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-800/50">
          <thead>
            <tr className="bg-gray-900/40">
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Name
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Document
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Email
              </th>
              <th className="px-6 py-4 text-center text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Check-in Time
              </th>
              <th className="px-6 py-4 text-center text-xs font-semibold text-gray-400 uppercase tracking-wider">
                QR
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/30">
            {sortedGuests.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <svg className="w-12 h-12 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <p className="text-gray-500 font-medium">No guests registered</p>
                    <p className="text-sm text-gray-600">Sync with Smartsheet to import guests</p>
                  </div>
                </td>
              </tr>
            ) : (
              sortedGuests.map((guest) => (
                <tr key={guest.id} className="border-b border-gray-700/30 hover:bg-gray-800/30 transition">
                  <td className="px-4 py-3 text-gray-100">{guest.name}</td>
                  <td className="px-4 py-3 text-gray-400 text-xs font-mono">{guest.document_number || '-'}</td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{guest.email || '-'}</td>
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
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
