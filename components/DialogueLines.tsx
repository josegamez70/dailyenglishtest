import type { ReactNode } from 'react';
import { speakerSlot, uniqueSpeakers } from '../mascot';

export function DialogueLines({
  turns,
  highlightIndex = null,
  className = '',
  transcript,
  renderLine,
}: {
  turns: { speaker: string; line: string }[];
  highlightIndex?: number | null;
  className?: string;
  transcript?: 'static' | 'synced';
  renderLine?: (line: string) => ReactNode;
}) {
  const speakers = uniqueSpeakers(turns);
  return (
    <div
      className={`dialogue-turns ${className}`.trim()}
      data-transcript={transcript}
    >
      {turns.map((turn, index) => {
        const slot = speakerSlot(turn.speaker, speakers);
        const active = highlightIndex === index;
        return (
          <p
            key={`${turn.speaker}-${index}`}
            className={`dialogue-turn dialogue-turn-${slot}${active ? ' is-active' : ''}`}
          >
            <span className="dialogue-speaker font-bold">{turn.speaker}:</span>{' '}
            {renderLine ? renderLine(turn.line) : turn.line}
          </p>
        );
      })}
    </div>
  );
}
