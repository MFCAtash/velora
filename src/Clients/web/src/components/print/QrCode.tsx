import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

interface QrCodeProps {
  value: string;
  label: string;
  className?: string;
}

const QUIET_ZONE = 4;

/**
 * Renders a real QR code as inline SVG from the MIT-licensed `qrcode-generator`
 * matrix. No external image service is called, so the code works offline and
 * prints with the same paper/ink tokens as the rest of the sheet.
 */
export function QrCode({ value, label, className }: QrCodeProps) {
  const { count, modules } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const moduleCount = qr.getModuleCount();
    const cells: { row: number; col: number }[] = [];
    for (let row = 0; row < moduleCount; row += 1) {
      for (let col = 0; col < moduleCount; col += 1) {
        if (qr.isDark(row, col)) cells.push({ row, col });
      }
    }
    return { count: moduleCount, modules: cells };
  }, [value]);

  const total = count + QUIET_ZONE * 2;
  const classes = className ? `qr-code ${className}` : 'qr-code';

  return (
    <svg
      className={classes}
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect className="qr-code-bg" width={total} height={total} />
      <g className="qr-code-modules" transform={`translate(${QUIET_ZONE} ${QUIET_ZONE})`}>
        {modules.map((cell) => (
          <rect key={`${cell.row}-${cell.col}`} x={cell.col} y={cell.row} width={1} height={1} />
        ))}
      </g>
    </svg>
  );
}
