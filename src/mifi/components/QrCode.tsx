import { useMemo } from 'react';

import { qrMatrix } from '@mifi/lib/wifi-qr';

const QUIET_ZONE = 4;

interface QrCodeProps {
  value: string;
  size: number;
}

export function QrCode({ value, size }: QrCodeProps) {
  const drawing = useMemo(() => {
    try {
      const matrix = qrMatrix(value);
      const total = matrix.length + QUIET_ZONE * 2;
      let path = '';
      matrix.forEach((row, r) => {
        row.forEach((dark, col) => {
          if (dark) path += `M${col + QUIET_ZONE} ${r + QUIET_ZONE}h1v1h-1z`;
        });
      });
      return { total, path };
    } catch {
      return null;
    }
  }, [value]);

  if (!drawing) {
    return (
      <div
        className="flex items-center justify-center bg-white p-4 text-center text-sm text-slate-900"
        style={{ width: size, height: size }}
      >
        These details are too long to fit in a QR code.
      </div>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${drawing.total} ${drawing.total}`}
      role="img"
      aria-label="QR code for joining the Wi-Fi network"
    >
      <rect x={0} y={0} width={drawing.total} height={drawing.total} fill="#FFFFFF" />
      <path d={drawing.path} fill="#000000" />
    </svg>
  );
}
