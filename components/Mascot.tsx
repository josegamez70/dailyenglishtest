import { useEffect, useState } from 'react';
import { CONFIG_MASCOT_IDS, MASCOTS, type MascotId } from '../mascot';

export function Mascot({
  id,
  size = 'md',
  loading = 'lazy',
  decoding = 'async',
  float = false,
  className = '',
  alt,
}: {
  id: MascotId;
  size?: 'sm' | 'md' | 'lg';
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
  float?: boolean;
  className?: string;
  alt?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [id]);
  if (failed) return null;
  const mascot = MASCOTS[id];
  const classes = ['mascot', `mascot-${size}`, float ? 'mascot-float' : '', className].filter(Boolean).join(' ');
  return (
    <span className="mascot-slot" data-mascot={id}>
      <img
        key={id}
        src={mascot.src}
        alt={alt ?? mascot.alt}
        width={mascot.width}
        height={mascot.height}
        loading={loading}
        decoding={decoding}
        className={classes}
        onError={() => setFailed(true)}
      />
    </span>
  );
}

function preloadConfigMascots() {
  if (typeof document === 'undefined') return;
  for (const id of CONFIG_MASCOT_IDS) {
    const href = MASCOTS[id].src;
    const image = new Image();
    image.decoding = 'sync';
    image.src = href;
    if (!document.querySelector(`link[rel="preload"][as="image"][href="${href}"]`)) {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = href;
      document.head.appendChild(link);
    }
  }
}

/** Create-exercise Cassie: all four Reading/Listening poses stay mounted so a toggle swaps instantly. */
export function ConfigMascot({
  id,
  size = 'sm',
}: {
  id: MascotId;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState<Partial<Record<MascotId, boolean>>>({});
  useEffect(() => {
    preloadConfigMascots();
  }, []);
  if (failed[id]) return null;
  return (
    <span className="mascot-slot mascot-stack" data-mascot={id}>
      {CONFIG_MASCOT_IDS.map((pose) => {
        const mascot = MASCOTS[pose];
        const active = pose === id;
        if (failed[pose]) return null;
        return (
          <img
            key={pose}
            src={mascot.src}
            alt={active ? mascot.alt : ''}
            aria-hidden={active ? undefined : true}
            width={mascot.width}
            height={mascot.height}
            loading="eager"
            decoding="sync"
            className={['mascot', `mascot-${size}`, active ? '' : 'mascot-idle'].filter(Boolean).join(' ')}
            onError={() => setFailed((current) => ({ ...current, [pose]: true }))}
          />
        );
      })}
    </span>
  );
}
