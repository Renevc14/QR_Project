'use client';

import { useState } from 'react';
import Link from 'next/link';
import QRScanner from '@/components/QRScanner';

interface CheckInResult {
  success: boolean;
  message: string;
  guest?: {
    name: string;
    email: string;
    checked_in_at: string;
  };
}

export default function ScannerPage() {
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleScan = async (qrCode: string) => {
    if (processing) return;

    setProcessing(true);
    setResult(null);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/checkin`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({ qr_code: qrCode }),
        }
      );

      const data: CheckInResult = await response.json();
      setResult(data);

      // Reproducir sonido según resultado
      if (data.success) {
        playSuccessSound();
      } else {
        playErrorSound();
      }

      // Limpiar resultado después de 5 segundos
      setTimeout(() => setResult(null), 5000);
    } catch (err: any) {
      setResult({
        success: false,
        message: `Error de conexión: ${err.message}`,
      });
      playErrorSound();
    } finally {
      setProcessing(false);
    }
  };

  const playSuccessSound = () => {
    const audio = new Audio('data:audio/wav;base64,UklGRhIAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQA=');
    audio.play().catch(() => {});
  };

  const playErrorSound = () => {
    const audio = new Audio('data:audio/wav;base64,UklGRhIAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQA=');
    audio.play().catch(() => {});
  };

  const handleError = (error: string) => {
    setResult({
      success: false,
      message: `Error de cámara: ${error}`,
    });
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="glass-effect border-b border-gray-800/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-white via-blue-100 to-purple-200 bg-clip-text text-transparent mb-2">
                Escaneo de QR
              </h1>
              <p className="text-sm text-gray-400">Registra el check-in de invitados en tiempo real</p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 glass-effect hover:bg-gray-800/60 text-gray-100 font-semibold py-3 px-6 rounded-xl transition-all hover:scale-[1.02]"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Volver al Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Result Display */}
        {result && (
          <div
            className={`mb-6 p-6 rounded-2xl border transition-all animate-in fade-in duration-300 ${
              result.success
                ? 'bg-green-500/10 border-green-500/30 glow-green'
                : 'bg-red-500/10 border-red-500/30'
            }`}
          >
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0">
                {result.success ? (
                  <div className="p-3 rounded-xl bg-green-500/20">
                    <svg className="w-10 h-10 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-red-500/20">
                    <svg className="w-10 h-10 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                )}
              </div>
              <div className="flex-1">
                <h3 className={`text-2xl font-bold mb-2 ${result.success ? 'text-green-300' : 'text-red-300'}`}>
                  {result.success ? '¡Check-in exitoso!' : 'Error'}
                </h3>
                <p className={`text-lg mb-2 ${result.success ? 'text-green-200' : 'text-red-200'}`}>{result.message}</p>
                {result.guest && (
                  <div className="mt-3 pt-3 border-t border-green-500/20">
                    <p className="font-semibold text-green-100">Invitado: {result.guest.name}</p>
                    {result.guest.email && <p className="text-sm text-green-200/80">Email: {result.guest.email}</p>}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Processing Indicator */}
        {processing && (
          <div className="mb-6 glass-effect rounded-2xl p-4 border border-blue-500/30">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-6 h-6 border-2 border-gray-700 border-t-blue-500 rounded-full animate-spin"></div>
              </div>
              <span className="text-blue-300 font-semibold">Procesando check-in...</span>
            </div>
          </div>
        )}

        {/* QR Scanner */}
        <QRScanner onScan={handleScan} onError={handleError} />

        {/* Instructions */}
        <div className="mt-8 glass-effect rounded-2xl p-6 border border-blue-500/20">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-blue-500/20">
              <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-gray-200">Instrucciones</h3>
          </div>
          <ul className="space-y-3 text-gray-300">
            <li className="flex items-start gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-sm font-bold">1</span>
              <span>Presiona "Iniciar Escaneo" para activar la cámara</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-sm font-bold">2</span>
              <span>Coloca el código QR frente a la cámara</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-sm font-bold">3</span>
              <span>El sistema procesará automáticamente el check-in</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-sm font-bold">4</span>
              <span>Verás una confirmación visual del resultado</span>
            </li>
          </ul>
        </div>
      </main>
    </div>
  );
}
