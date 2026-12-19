import type { ReactNode } from 'react';

function Frame({ children, sky }: { children: ReactNode; sky: string }) {
  return (
    <svg viewBox="0 0 320 240" className="vhs-scene-art" aria-hidden="true">
      <rect width="320" height="240" fill={sky} />
      {children}
    </svg>
  );
}

export function VhsScene({ tapeId }: { tapeId: string }) {
  if (tapeId === 'last-boarding-call') {
    return (
      <Frame sky="#1b2433">
        <rect x="0" y="150" width="320" height="90" fill="#2a3344" />
        <rect x="18" y="28" width="150" height="78" rx="3" fill="#0b1220" stroke="#7dd3fc" strokeWidth="2" />
        <text x="28" y="52" fill="#fde68a" fontSize="11" fontFamily="monospace">DEPARTURES</text>
        <text x="28" y="72" fill="#86efac" fontSize="12" fontFamily="monospace">LISBON  23:40</text>
        <text x="28" y="92" fill="#fca5a5" fontSize="12" fontFamily="monospace">GATE 12</text>
        <rect x="210" y="70" width="78" height="110" fill="#111827" />
        <rect x="222" y="86" width="54" height="70" fill="#fbbf24" opacity="0.35" />
        <circle cx="70" cy="168" r="10" fill="#f8fafc" />
        <rect x="62" y="178" width="16" height="28" fill="#38bdf8" />
        <circle cx="118" cy="170" r="10" fill="#fde68a" />
        <rect x="110" y="180" width="16" height="26" fill="#fb7185" />
        <rect x="250" y="188" width="28" height="16" rx="2" fill="#60a5fa" />
      </Frame>
    );
  }
  if (tapeId === 'coffee-shop-mix-up') {
    return (
      <Frame sky="#3f2a1d">
        <rect x="0" y="0" width="320" height="90" fill="#5b3a29" />
        <rect x="24" y="24" width="70" height="40" fill="#fde68a" opacity="0.8" />
        <rect x="0" y="150" width="320" height="90" fill="#7c4a32" />
        <rect x="40" y="118" width="240" height="18" fill="#d6b48a" />
        <ellipse cx="110" cy="112" rx="16" ry="8" fill="#f8fafc" />
        <ellipse cx="200" cy="112" rx="16" ry="8" fill="#1f2937" />
        <circle cx="96" cy="168" r="11" fill="#fde68a" />
        <rect x="86" y="180" width="20" height="30" fill="#fb7185" />
        <circle cx="214" cy="168" r="11" fill="#fdba74" />
        <rect x="204" y="180" width="20" height="30" fill="#38bdf8" />
        <text x="188" y="104" fill="#fef3c7" fontSize="9" fontFamily="sans-serif">LEO</text>
      </Frame>
    );
  }
  if (tapeId === 'midnight-payphone') {
    return (
      <Frame sky="#071018">
        <rect x="0" y="170" width="320" height="70" fill="#111827" />
        <circle cx="250" cy="42" r="16" fill="#e5e7eb" opacity="0.8" />
        <rect x="128" y="48" width="64" height="130" rx="4" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
        <rect x="140" y="62" width="40" height="36" fill="#0f172a" />
        <rect x="148" y="112" width="24" height="40" rx="8" fill="#334155" />
        <circle cx="160" cy="78" r="4" fill="#f87171" />
        <rect x="40" y="150" width="8" height="50" fill="#334155" />
        <circle cx="44" cy="146" r="10" fill="#fbbf24" opacity="0.7" />
      </Frame>
    );
  }
  if (tapeId === 'missing-briefcase') {
    return (
      <Frame sky="#1c1917">
        <rect x="0" y="160" width="320" height="80" fill="#292524" />
        <rect x="36" y="40" width="90" height="120" fill="#44403c" />
        <rect x="48" y="54" width="28" height="36" fill="#fde68a" opacity="0.45" />
        <rect x="86" y="54" width="28" height="36" fill="#1c1917" />
        <rect x="170" y="128" width="70" height="18" fill="#78716c" />
        <rect x="188" y="108" width="36" height="22" rx="2" fill="#b45309" />
        <rect x="196" y="100" width="20" height="8" fill="#78350f" />
        <circle cx="250" cy="150" r="10" fill="#f5d0a9" />
        <rect x="240" y="160" width="20" height="28" fill="#0f766e" />
      </Frame>
    );
  }
  if (tapeId === 'neon-diner-1994') {
    return (
      <Frame sky="#12081c">
        <rect x="0" y="150" width="320" height="90" fill="#1f1230" />
        <text x="78" y="48" fill="#f0abfc" fontSize="22" fontFamily="sans-serif">DINER</text>
        <rect x="40" y="70" width="240" height="90" fill="#2a1840" stroke="#e879f9" strokeWidth="2" />
        <rect x="58" y="88" width="70" height="50" fill="#67e8f9" opacity="0.35" />
        <rect x="190" y="96" width="28" height="48" fill="#111827" />
        <circle cx="204" cy="108" r="6" fill="#f472b6" />
        <path d="M20 40 L40 70 M280 36 L300 78" stroke="#93c5fd" strokeWidth="2" opacity="0.6" />
        <text x="150" y="140" fill="#fde68a" fontSize="12" fontFamily="monospace">11:47</text>
      </Frame>
    );
  }
  return (
    <Frame sky="#1e1b18">
      <rect x="0" y="168" width="320" height="72" fill="#292524" />
      <rect x="48" y="118" width="224" height="54" fill="#44403c" />
      <rect x="70" y="70" width="36" height="48" fill="#a8a29e" />
      <rect x="142" y="64" width="36" height="54" fill="#d6d3d1" />
      <rect x="214" y="70" width="36" height="48" fill="#a8a29e" />
      <rect x="118" y="128" width="28" height="16" fill="#f5f5f4" />
      <rect x="176" y="128" width="28" height="16" fill="#fecaca" />
      <circle cx="160" cy="48" r="8" fill="#fde68a" />
    </Frame>
  );
}
