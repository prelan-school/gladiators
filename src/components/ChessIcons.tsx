import type { PieceType, WeaponType } from '../chess/engine';

export function ArenaCrestSvg({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <polygon
        points="32,4 58,18 58,46 32,60 6,46 6,18"
        stroke="#c8a055"
        strokeWidth="2.2"
        fill="#1a1f27"
      />
      <polygon
        points="32,10 52,21 52,43 32,54 12,43 12,21"
        stroke="#726552"
        strokeWidth="1.2"
        fill="none"
      />
      <path
        d="M24 22L28 30L32 19L36 30L40 22L42 40H22L24 22Z"
        fill="#e6decb"
        stroke="#c8a055"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="20" y="42" width="24" height="4" rx="1" fill="#c8a055" />
    </svg>
  );
}

export function PieceGlyphSvg({
  type,
  color = 'w',
  className = 'w-4 h-4',
}: {
  type: PieceType;
  color?: 'w' | 'b';
  className?: string;
}) {
  const fill = color === 'w' ? '#e8e0cf' : '#2e343e';
  const stroke = color === 'w' ? '#8c7548' : '#8a98aa';

  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {type === 'p' && (
        <path
          d="M12 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm-2 7h4l1.5 6h-7L10 12Zm-3 7h10v2H7v-2Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
      {type === 'r' && (
        <path
          d="M7 4h2v2h2V4h2v2h2V4h2v5l-1.5 1.5V17h1.5v3H7v-3h1.5v-6.5L7 9V4Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
      {type === 'n' && (
        <path
          d="M15 4l-4 1.5L7 9.5l2 2 2.5-1.5L10 15l-2 2v3h9v-3l-2-2V9l2-2-2-3Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
      {type === 'b' && (
        <path
          d="M12 3l2.5 3.5-2.5 5.5 2 5H10l2-5-2.5-5.5L12 3Zm-5 15h10v2H7v-2Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
      {type === 'q' && (
        <path
          d="M4 8l4 4 4-6 4 6 4-4-2 9H6L4 8Zm2 10h12v2H6v-2Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
      {type === 'k' && (
        <path
          d="M11 3h2v2h2v2h-2v2.5l4 2.5-1.5 6H8.5L7 12l4-2.5V7H9V5h2V3Zm-4 16h10v2H7v-2Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function WeaponGlyphSvg({
  weapon,
  className = 'w-4 h-4',
}: {
  weapon: WeaponType;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {weapon === 'sword' && (
        <path
          d="M18 4l2 2-9 9-2-2 9-9Zm-9.5 8.5L11.5 15.5M6 15l3 3M5 19l2-2"
          stroke="#e4bd73"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {weapon === 'hammer' && (
        <path
          d="M8 5h8v5H8V5Zm4 5v10m-3 0h6"
          stroke="#d4966a"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {weapon === 'lightning' && (
        <path
          d="M13 3L6 13h5l-1 8 8-10h-5l0-8Z"
          stroke="#7dd3f5"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
