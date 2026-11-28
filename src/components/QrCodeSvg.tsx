interface QrCodeSvgProps {
  value: string;
  size?: number;
}

export function QrCodeSvg({ value, size = 160 }: QrCodeSvgProps) {
  const grid = 21;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const cells: Array<{ x: number; y: number }> = [];
  const isFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= grid - 7 && y < 7) || (x < 7 && y >= grid - 7);

  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      if (isFinder(x, y)) {
        const lx = x >= grid - 7 ? x - (grid - 7) : x;
        const ly = y >= grid - 7 ? y - (grid - 7) : y;
        const border = lx === 0 || lx === 6 || ly === 0 || ly === 6;
        const center = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
        if (border || center) cells.push({ x, y });
      } else {
        const seed = Math.imul(hash ^ (x * 37 + y * 91), 2654435761) >>> 0;
        if ((seed & 1) === 1) cells.push({ x, y });
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid} ${grid}`}
      className="rounded-lg bg-foreground p-2.5 text-background"
      role="img"
      aria-label={`QR code ${value}`}
    >
      {cells.map((c) => (
        <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={1} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}