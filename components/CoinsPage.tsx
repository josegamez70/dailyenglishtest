import { useState } from 'react';
import { useSyncExternalStore } from 'react';
import { BackButton } from './BackButton';
import {
  buyCoffee,
  buyShopItem,
  COFFEE_PRICE,
  COIN_CAP,
  getCoinState,
  noteSituationCoins,
  SHOP_ITEMS,
  subscribeCoins,
  type ShopItemId,
} from '../coins';
import '../coins.css';

type CafeStep = 'order' | 'served' | 'short' | 'closed' | 'again';

export function CoinsPage({ onBack }: { onBack: () => void }) {
  const coins = useSyncExternalStore(subscribeCoins, getCoinState, getCoinState);
  const [view, setView] = useState<'shop' | 'cafe'>('shop');
  const [note, setNote] = useState<string | null>(null);
  const [cafe, setCafe] = useState<CafeStep>('order');
  const [busy, setBusy] = useState(false);
  const shopClass = [
    'coin-shop',
    coins.items.includes('wallpaper-teal') ? 'is-teal' : '',
    coins.items.includes('titlebar-navy') ? 'is-navy' : '',
  ].filter(Boolean).join(' ');

  const buy = (id: ShopItemId) => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    void buyShopItem(id).then((result) => {
      setBusy(false);
      if (result.missing) {
        setNote('The coin book is not open yet. Nothing was charged.');
        return;
      }
      if (result.duplicate) {
        setNote('You already keep this item.');
        return;
      }
      if (result.short) {
        setNote('Not enough coins for that item.');
        return;
      }
      if (result.ok) setNote('Saved. Coins are practice points, not money.');
      else setNote('That item could not be saved.');
    });
  };

  const orderCoffee = () => {
    if (busy) return;
    setBusy(true);
    void buyCoffee().then((result) => {
      setBusy(false);
      if (result.missing) {
        setCafe('closed');
        return;
      }
      if (result.duplicate) {
        setCafe('again');
        return;
      }
      if (result.short || result.ok === false) {
        setCafe('short');
        return;
      }
      setCafe('served');
      noteSituationCoins('situation:cafe');
    });
  };

  const finishWater = () => {
    setCafe('served');
    noteSituationCoins('situation:cafe');
  };

  return (
    <div className="mx-auto w-full max-w-xl">
      <BackButton onClick={onBack} label="Back" />
      <div className={shopClass}>
        <div className="coin-titlebar">
          <span>{view === 'cafe' ? 'At the Café' : 'DET Coins'}</span>
          <span aria-hidden="true">_ □ ×</span>
        </div>
        <div className="coin-body">
          {view === 'shop' && (
            <>
              <p className="text-base">Practice points for this account. They are not money and cannot be bought.</p>
              <p className="mt-2 text-base">
                {coins.missing
                  ? 'The coin book is not open yet. The counter stays closed until the database update.'
                  : `Balance ${coins.balance ?? 0}. Up to ${coins.cap || COIN_CAP} coins a day from practice, on the Madrid calendar. The first finish of an exercise counts.`}
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>Exercise: 10 coins, or 15 when the score is 80% or higher.</li>
                <li>Daily challenge: 20.</li>
                <li>Each 7-day streak: 50.</li>
                <li>A finished situation: 15.</li>
              </ul>
              <div className="mt-4 space-y-2">
                {SHOP_ITEMS.map((item) => {
                  const owned = coins.items.includes(item.id);
                  return (
                    <div key={item.id} className="coin-item p-3">
                      <p className="text-lg font-bold">{item.name} · {item.price}</p>
                      <p className="text-sm">{item.spanish}</p>
                      <p className="mt-1 text-sm">{item.note}</p>
                      <button
                        type="button"
                        disabled={busy || owned || coins.missing}
                        onClick={() => buy(item.id)}
                        className="mt-2 border-2 border-slate-900 bg-white px-3 py-2 text-base font-bold disabled:opacity-60"
                      >
                        {owned ? 'Kept' : coins.missing ? 'Not open yet' : `Get for ${item.price}`}
                      </button>
                    </div>
                  );
                })}
              </div>
              {note && <p className="mt-3 text-base" role="status">{note}</p>}
              <button type="button" onClick={() => { setView('cafe'); setCafe('order'); }} className="mt-4 w-full border-2 border-slate-900 bg-white py-3 text-lg font-bold">
                At the Café
              </button>
            </>
          )}
          {view === 'cafe' && (
            <>
              <button type="button" onClick={() => setView('shop')} className="text-sm font-bold underline">Back to the shop</button>
              <div className="cafe-scene mt-3" aria-hidden="true">
                <div className="cafe-window" />
                <div className="cafe-cup" />
                <div className="cafe-counter" />
              </div>
              <p className="mt-3 text-sm font-bold">Turn 1 · The barista</p>
              <p className="cafe-line mt-2 p-3 text-lg">Good morning. A coffee is {COFFEE_PRICE} coins. Water is free.</p>
              {cafe === 'order' && (
                <div className="mt-3 flex flex-col gap-2">
                  <button type="button" disabled={busy} onClick={orderCoffee} className="border-2 border-slate-900 bg-white px-3 py-3 text-left text-base font-bold">
                    A coffee, please. ({COFFEE_PRICE} coins)
                  </button>
                  <button type="button" disabled={busy} onClick={finishWater} className="border-2 border-slate-900 bg-white px-3 py-3 text-left text-base">
                    Just water, thank you.
                  </button>
                </div>
              )}
              {cafe === 'served' && <p className="cafe-line mt-3 p-3 text-base" role="status">Here you are. Sit as long as you like. This visit counts once.</p>}
              {cafe === 'short' && (
                <p className="cafe-line mt-3 p-3 text-base" role="status">
                  You do not have {COFFEE_PRICE} coins{coins.balance == null ? '' : ` (you have ${coins.balance})`}. Water is free today.
                  <button type="button" onClick={finishWater} className="mt-2 block border-2 border-slate-900 bg-white px-3 py-2 font-bold">Water, please.</button>
                </p>
              )}
              {cafe === 'closed' && <p className="cafe-line mt-3 p-3 text-base" role="status">The coin book is not open yet, so the coffee cannot be charged. Water is free.</p>}
              {cafe === 'again' && <p className="cafe-line mt-3 p-3 text-base" role="status">You already paid for a coffee today. Water is free if you want to stay.</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
