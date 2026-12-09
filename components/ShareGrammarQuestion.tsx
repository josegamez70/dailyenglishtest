import { useMemo, useState } from 'react';
import {
  freshOrder,
  grammarFormatLabel,
  placeChunk,
  placedTexts,
  presentChunks,
  presentOptions,
  presentOrderChunks,
  resetOrder,
  undoChunk,
  type GrammarItem,
  type OrderProgress,
} from '../grammarSet';
import { holdScroll } from '../holdScroll';
import { encodeGrammarAnswer } from '../shareGrammar';

const OPTION = 'share-option w-full whitespace-normal break-words rounded-lg border-2 border-slate-900 bg-white px-4 py-3 text-left text-lg font-semibold text-slate-900 dark:border-slate-300 dark:bg-slate-700 dark:text-slate-50';

/**
 * The public share player for one grammar item.
 * Match, order, choice, and rewrite use the same place / undo / grade rules as Grammar.
 */
export function ShareGrammarQuestion({
  item,
  locked,
  onCommit,
}: {
  item: GrammarItem;
  locked: boolean;
  onCommit: (encoded: string) => void;
}) {
  const [selected, setSelected] = useState('');
  const [typed, setTyped] = useState('');
  const [placed, setPlaced] = useState<string[]>([]);
  const [order, setOrder] = useState<OrderProgress>(() => (
    item.kind === 'order' ? freshOrder(presentOrderChunks(item.chunks, item.chunks.join('|'))) : { placed: [], pool: [] }
  ));
  const [seen, setSeen] = useState(item);

  const endings = useMemo(
    () => (item.kind === 'match' ? presentChunks(item.right, item.left.join('|')) : []),
    [item],
  );
  const options = useMemo(
    () => (item.kind === 'choice' ? presentOptions(item.options, item.prompt) : []),
    [item],
  );
  const shuffled = useMemo(
    () => (item.kind === 'order' ? presentOrderChunks(item.chunks, item.chunks.join('|')) : []),
    [item],
  );

  if (seen !== item) {
    setSeen(item);
    setSelected('');
    setTyped('');
    setPlaced([]);
    setOrder(item.kind === 'order' ? freshOrder(shuffled) : { placed: [], pool: [] });
  }

  const ready = item.kind === 'choice'
    ? selected.length > 0
    : item.kind === 'rewrite'
      ? typed.trim().length > 0
      : item.kind === 'match'
        ? placed.length === item.left.length
        : order.placed.length === shuffled.length;
  const chosenOrder = item.kind === 'order' ? placedTexts(order.placed, shuffled) : [];
  const matchPool = item.kind === 'match' ? endings.filter((text) => !placed.includes(text)) : [];

  const commit = () => {
    if (!ready || locked) return;
    if (item.kind === 'order') onCommit(encodeGrammarAnswer(item, placedTexts(order.placed, shuffled)));
    else if (item.kind === 'match') onCommit(encodeGrammarAnswer(item, placed));
    else if (item.kind === 'rewrite') onCommit(encodeGrammarAnswer(item, typed));
    else onCommit(encodeGrammarAnswer(item, selected));
  };

  return (
    <div data-grammar-kind={item.kind}>
      <p className="mt-2 text-sm font-bold uppercase tracking-wide text-blue-800 dark:text-blue-200">{grammarFormatLabel(item)}</p>
      <h2 className="mt-2 text-xl font-bold">{item.prompt}</h2>
      {item.kind === 'rewrite' && <p className="mt-2 text-base">Use this word: <span className="font-bold">{item.keyword}</span></p>}
      {item.kind === 'choice' && (
        <div className="mt-3 flex flex-col gap-2">
          {options.map((option, optionIndex) => {
            const state = !locked
              ? (option === selected ? 'selected' : 'idle')
              : option === item.correctAnswer
                ? 'correct'
                : option === selected
                  ? 'wrong'
                  : 'idle';
            return (
              <button
                key={`${option}-${optionIndex}`}
                type="button"
                aria-pressed={option === selected}
                data-share-choice={state}
                aria-disabled={locked}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => holdScroll(() => { if (!locked) setSelected(option); })}
                className={OPTION}
              >
                <span className="font-semibold">{String.fromCharCode(65 + optionIndex)}.</span> {option}
              </button>
            );
          })}
        </div>
      )}
      {item.kind === 'rewrite' && (
        <textarea
          value={typed}
          rows={3}
          disabled={locked}
          onChange={(event) => setTyped(event.target.value)}
          className="mt-3 w-full rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-base text-slate-900 dark:border-slate-100 dark:bg-slate-800 dark:text-slate-50"
        />
      )}
      {item.kind === 'match' && (
        <>
          <p className="mt-2 text-base">Tap an ending for each start, in order.</p>
          <ol className="mt-3 space-y-2">
            {item.left.map((part, partIndex) => (
              <li key={`${part}-${partIndex}`} data-match-slot={partIndex + 1} className="rounded-lg border-2 border-slate-300 px-3 py-2 text-base text-slate-900 dark:border-slate-500 dark:text-slate-50">
                <span className="font-semibold">{partIndex + 1}.</span> {part}
                <span className="mt-1 block text-slate-700 dark:text-slate-200">{placed[partIndex] || 'Ending…'}</span>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              aria-disabled={locked || placed.length === 0}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => holdScroll(() => { if (!locked && placed.length > 0) setPlaced((current) => current.slice(0, -1)); })}
              className={`rounded-lg border-2 border-slate-700 px-4 py-2 text-base font-semibold dark:border-slate-200 ${locked || placed.length === 0 ? 'opacity-50' : ''}`}
            >
              Undo
            </button>
            <button
              type="button"
              aria-disabled={locked || placed.length === 0}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => holdScroll(() => { if (!locked && placed.length > 0) setPlaced([]); })}
              className={`rounded-lg border-2 border-slate-700 px-4 py-2 text-base font-semibold dark:border-slate-200 ${locked || placed.length === 0 ? 'opacity-50' : ''}`}
            >
              Reset
            </button>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            {matchPool.map((text, index) => (
              <button
                key={`${text}-${index}`}
                type="button"
                data-share-choice="idle"
                aria-disabled={locked}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => holdScroll(() => { if (!locked) setPlaced((current) => [...current, text]); })}
                className={OPTION}
              >
                {text}
              </button>
            ))}
          </div>
        </>
      )}
      {item.kind === 'order' && (
        <>
          <p className="mt-2 text-base">Tap the parts in the right order.</p>
          <div className="mt-3 min-h-16 rounded-lg border-2 border-dashed border-slate-400 p-3 dark:border-slate-500">
            {chosenOrder.length === 0 && <p className="text-slate-600 dark:text-slate-300">Your order will appear here.</p>}
            <ol className="space-y-2">
              {chosenOrder.map((text, partIndex) => (
                <li key={`${partIndex}-${text}`} className="rounded-lg bg-slate-100 px-3 py-2 text-base text-slate-900 dark:bg-slate-700 dark:text-slate-50">
                  <span className="font-semibold">{partIndex + 1}.</span> {text}
                </li>
              ))}
            </ol>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              aria-disabled={locked || order.placed.length === 0}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => holdScroll(() => { if (!locked && order.placed.length > 0) setOrder((current) => undoChunk(current, shuffled)); })}
              className={`rounded-lg border-2 border-slate-700 px-4 py-2 text-base font-semibold dark:border-slate-200 ${locked || order.placed.length === 0 ? 'opacity-50' : ''}`}
            >
              Undo
            </button>
            <button
              type="button"
              aria-disabled={locked || order.placed.length === 0}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => holdScroll(() => { if (!locked && order.placed.length > 0) setOrder(resetOrder(shuffled)); })}
              className={`rounded-lg border-2 border-slate-700 px-4 py-2 text-base font-semibold dark:border-slate-200 ${locked || order.placed.length === 0 ? 'opacity-50' : ''}`}
            >
              Reset
            </button>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            {order.pool.map((chunk) => (
              <button
                key={chunk.id}
                type="button"
                data-share-choice="idle"
                aria-disabled={locked}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => holdScroll(() => { if (!locked) setOrder((current) => placeChunk(current, chunk.id)); })}
                className={OPTION}
              >
                {chunk.text}
              </button>
            ))}
          </div>
        </>
      )}
      {!locked && (
        <button
          type="button"
          aria-disabled={!ready}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => holdScroll(commit)}
          className={`mt-4 w-full rounded-lg py-3 text-lg font-bold ${ready ? 'bg-green-700 text-white' : 'cursor-not-allowed bg-slate-300 text-slate-700'}`}
        >
          Check
        </button>
      )}
    </div>
  );
}
