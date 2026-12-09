import { useEffect, useSyncExternalStore } from 'react';
import { getCoinState, refreshCoins, subscribeCoins } from '../coins';
import '../coins.css';

export function CoinCounter({ onOpen }: { onOpen: () => void }) {
  const coins = useSyncExternalStore(subscribeCoins, getCoinState, getCoinState);
  useEffect(() => {
    void refreshCoins();
  }, []);
  const framed = coins.items.includes('frame-gold');
  const label = coins.balance == null ? '—' : String(coins.balance);
  return (
    <button
      type="button"
      className={framed ? 'coin-counter is-framed shrink-0' : 'coin-counter shrink-0'}
      aria-label={coins.missing ? 'DET Coins, not open yet' : `DET Coins, ${label}`}
      onClick={onOpen}
    >
      <span className="coin-mark" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
