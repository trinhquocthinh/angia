import { encode } from 'uqr';

type Props = {
  value: string;
  label?: string;
  size?: number;
};

// Sinh mã QR SVG thuần React tại chỗ bằng uqr (0 gọi mạng ngoài, 0 dangerouslySetInnerHTML).
export function QrCodeSvg({ value, label = 'Mã QR liên kết mời', size = 216 }: Props) {
  const { size: modules, data } = encode(value, { ecc: 'M', border: 2 });
  const commands: string[] = [];
  for (let y = 0; y < modules; y += 1) {
    const row = data[y];
    if (!row) continue;
    for (let x = 0; x < modules; x += 1) {
      if (row[x]) commands.push(`M${x},${y}h1v1h-1z`);
    }
  }
  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${modules} ${modules}`}
      shapeRendering="crispEdges"
      className="h-auto max-w-full rounded-xl bg-surface p-2 text-text-primary shadow-stitch-sm"
    >
      <rect width={modules} height={modules} fill="var(--color-surface)" />
      <path d={commands.join('')} fill="currentColor" />
    </svg>
  );
}
