// API Route para generar imagen QR
import type { NextApiRequest, NextApiResponse } from 'next';
import QRCode from 'qrcode';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { code, size = 300 } = req.query;

  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'QR code is required' });
  }

  try {
    const qrSize = parseInt(size as string, 10);

    // Generar QR como PNG
    const qrBuffer = await QRCode.toBuffer(code, {
      width: qrSize,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(qrBuffer);
  } catch (error: any) {
    console.error('QR generation error:', error);
    res.status(500).json({ error: 'Failed to generate QR code' });
  }
}
