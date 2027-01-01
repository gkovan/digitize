const DISCS = [
  { label: 'DVD', x: 44 },
  { label: 'CD', x: 114 },
];

const FILES = [
  { label: 'MP4', y: 14 },
  { label: 'MOV', y: 76 },
  { label: 'ISO', y: 138 },
];

/** Legacy media (VHS, MiniDV, DVD, CD) turning into digital files. */
export function MediaGraphic() {
  return (
    <svg
      viewBox="0 0 320 200"
      className="h-auto w-full max-w-[360px] text-foreground"
      role="img"
      aria-label="VHS tapes, MiniDV tapes, DVDs and CDs being converted to digital files"
      data-testid="home-media-graphic"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      {/* VHS cassette */}
      <rect x="12" y="14" width="134" height="64" rx="6" />
      <circle cx="49" cy="40" r="12" />
      <circle cx="109" cy="40" r="12" />
      <Label x={79} y={70} text="VHS" />

      {/* MiniDV cassette */}
      <rect x="34" y="90" width="90" height="44" rx="4" />
      <circle cx="58" cy="106" r="7" />
      <circle cx="100" cy="106" r="7" />
      <Label x={79} y={128} text="MiniDV" />

      {DISCS.map((disc) => (
        <g key={disc.label}>
          <circle cx={disc.x} cy="170" r="27" />
          <circle cx={disc.x} cy="162" r="5" />
          <Label x={disc.x} y={187} text={disc.label} />
        </g>
      ))}

      {/* Arrow */}
      <path d="M164 100h56m-14-14 14 14-14 14" strokeWidth="5" />

      {FILES.map((file) => (
        <g key={file.label}>
          <path d={`M240 ${file.y}h46l18 18v30h-64z M286 ${file.y}v18h18`} />
          <Label x={272} y={file.y + 38} text={file.label} />
        </g>
      ))}
    </svg>
  );
}

function Label({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize="13" fill="currentColor" stroke="none">
      {text}
    </text>
  );
}
