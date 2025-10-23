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
            Lista de Invitados
          </h2>
          <div className="text-sm text-gray-400">
            {sortedGuests.length} {sortedGuests.length === 1 ? 'invitado' : 'invitados'}
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-800/50">
          <thead>
            <tr className="bg-gray-900/40">
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Nombre
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Email
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Código QR
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Estado / Check-in
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/30">
            {sortedGuests.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <svg className="w-12 h-12 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <p className="text-gray-500 font-medium">No hay invitados registrados</p>
                    <p className="text-sm text-gray-600">Sincroniza con Smartsheet para importar invitados</p>
                  </div>
                </td>
              </tr>
            ) : (
              sortedGuests.map((guest) => (
                <tr
                  key={guest.id}
                  className={`hover:bg-gray-800/20 transition-colors ${
                    guest.checked_in ? 'bg-green-500/5' : ''
                  }`}
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${
                        guest.checked_in ? 'bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.6)]' : 'bg-gray-600'
                      }`} />
                      <div className="text-sm font-medium text-gray-100">{guest.name}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-400">{guest.email || '-'}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <code className="text-xs font-mono px-2 py-1 rounded bg-gray-800/50 text-blue-400 border border-gray-700/50">
                      {guest.qr_code}
                    </code>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                      <span
                        className={`px-3 py-1 inline-flex items-center gap-1.5 text-xs leading-5 font-semibold rounded-full w-fit ${
                          guest.checked_in
                            ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {guest.checked_in ? (
                          <>
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                            Presente
                          </>
                        ) : (
                          <>
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                            </svg>
                            Pendiente
                          </>
                        )}
                      </span>
                      {guest.checked_in_at && (
                        <span className="text-xs text-gray-500">
                          {new Date(guest.checked_in_at).toLocaleString('es-ES', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </span>
                      )}
                    </div>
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
