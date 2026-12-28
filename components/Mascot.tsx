import { useState } from 'react';
import { MASCOTS, type MascotId } from '../mascot';

export function Mascot({
  id,
  size = 'md',
  loading = 'lazy',
  float = false,
  className = '',
}: {
  id: MascotId;
  size?: 'sm' | 'md' | 'lg';
  loading?: 'lazy' | 'eager';
  float?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const mascot = MASCOTS[id];
  const classes = ['mascot', `mascot-${size}`, float ? 'mascot-float' : '', className].filter(Boolean).join(' ');
  return (
    <span className="mascot-slot" data-mascot={id}>
      <img
        src={mascot.src}
        alt={mascot.alt}
        width={mascot.width}
        height={mascot.height}
        loading={loading}
        decoding="async"
        className={classes}
        onError={() => setFailed(true)}
      />
    </span>
  );
}
