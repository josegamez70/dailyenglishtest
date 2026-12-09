import { getSupabase } from './auth';
import { COIN_CAP, type ShopItemId } from './coinRules';

export { COFFEE_PRICE, COIN_CAP, SHOP_ITEMS, exerciseCoins, shopPrice, type ShopItemId } from './coinRules';

export type CoinState = {
  missing: boolean;
  balance: number | null;
  today: number;
  cap: number;
  items: string[];
};

type Listener = () => void;

let state: CoinState = { missing: false, balance: null, today: 0, cap: COIN_CAP, items: [] };
const listeners = new Set<Listener>();

function publish(next: CoinState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function getCoinState(): CoinState {
  return state;
}

export function subscribeCoins(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function coinsMissing(error: { code?: string; message?: string } | null): boolean {
  const message = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase();
  return message.includes('pgrst202')
    || message.includes('42883')
    || message.includes('42p01')
    || message.includes('does not exist')
    || message.includes('schema cache');
}

function readState(value: unknown, missing: boolean): CoinState {
  const row = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const items = Array.isArray(row.items) ? row.items.filter((item): item is string => typeof item === 'string') : state.items;
  const balance = typeof row.balance === 'number' ? row.balance : missing ? null : state.balance;
  return {
    missing,
    balance,
    today: typeof row.today === 'number' ? row.today : 0,
    cap: typeof row.cap === 'number' ? row.cap : COIN_CAP,
    items,
  };
}

export async function refreshCoins(): Promise<CoinState> {
  const supabase = getSupabase();
  if (!supabase) {
    publish({ ...state, missing: true, balance: null });
    return getCoinState();
  }
  const { data, error } = await supabase.rpc('coin_state');
  if (error) {
    publish({ ...state, missing: coinsMissing(error), balance: coinsMissing(error) ? null : state.balance });
    return getCoinState();
  }
  publish(readState(data, false));
  return getCoinState();
}

async function callCoins(name: 'award_coins' | 'spend_coins', args: Record<string, unknown>): Promise<Record<string, unknown> & { missing: boolean }> {
  const supabase = getSupabase();
  if (!supabase) return { missing: true, ok: false };
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    const missing = coinsMissing(error);
    if (missing) publish({ ...state, missing: true, balance: null });
    return { missing, ok: false };
  }
  const next = readState(data, false);
  if (typeof (data as { balance?: unknown })?.balance === 'number' || Array.isArray((data as { items?: unknown })?.items)) {
    publish(next);
  }
  return { ...(data as Record<string, unknown>), missing: false };
}

/** The server decides the amount. A repeated source key pays nothing. */
export function noteExerciseCoins(sourceKey: string, percent: number): void {
  void callCoins('award_coins', { p_reason: 'exercise', p_source_key: sourceKey.slice(0, 120), p_percent: percent })
    .then(() => callCoins('award_coins', { p_reason: 'streak', p_source_key: 'streak', p_percent: 0 }));
}

export function noteDailyCoins(): void {
  void callCoins('award_coins', { p_reason: 'daily', p_source_key: 'daily', p_percent: 0 });
}

export function noteSituationCoins(sourceKey: string): void {
  void callCoins('award_coins', { p_reason: 'situation', p_source_key: sourceKey, p_percent: 0 });
}

export function buyShopItem(id: ShopItemId): Promise<Record<string, unknown> & { missing: boolean }> {
  return callCoins('spend_coins', { p_kind: 'shop', p_item: id });
}

export function buyCoffee(): Promise<Record<string, unknown> & { missing: boolean }> {
  return callCoins('spend_coins', { p_kind: 'cafe', p_item: 'coffee' });
}
