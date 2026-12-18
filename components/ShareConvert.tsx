import type { ShareMissDraft } from '../shareGuest';

export function ShareLevelBadge({ label }: { label: string }) {
  if (!label) return null;
  return <span className="share-level">{label}</span>;
}

export function ShareCreateCta() {
  return (
    <a href="/" className="share-create">
      Crea el tuyo: elige nivel y tema
    </a>
  );
}

export function ShareGuestOffer({
  missed,
  onSave,
}: {
  missed: ShareMissDraft[];
  onSave: () => void;
}) {
  if (missed.length === 0) {
    return (
      <div className="share-offer">
        <p className="share-offer-copy">¡Pleno! Créate la cuenta gratis para guardar tu progreso y tu vocabulario en próximos ejercicios.</p>
        <a href="/#sign-in" className="share-offer-action">Crear cuenta gratis</a>
      </div>
    );
  }
  return (
    <div className="share-offer">
      <p className="share-offer-copy">Has fallado estas palabras: créate la cuenta gratis y te las guardo para repasarlas.</p>
      <ul className="share-chips">
        {missed.map((item) => <li key={item.term}>{item.term}</li>)}
      </ul>
      <button type="button" className="share-offer-action" onClick={onSave}>Crear cuenta gratis y guardar</button>
    </div>
  );
}
