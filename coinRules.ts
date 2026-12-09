export const COIN_CAP = 150;
export const COFFEE_PRICE = 8;

export const SHOP_ITEMS = [
  { id: 'streak-protector', name: 'Streak protector', spanish: 'Protector de racha', price: 40, note: 'Keeps one missed day for later. It is stored here and does not change the streak count yet.' },
  { id: 'wallpaper-teal', name: 'Teal wallpaper', spanish: 'Fondo verde', price: 25, note: 'Colours this coins window only.' },
  { id: 'titlebar-navy', name: 'Navy title bar', spanish: 'Barra azul', price: 25, note: 'Colours the title bar of this window only.' },
  { id: 'frame-gold', name: 'Gold profile frame', spanish: 'Marco dorado', price: 30, note: 'A gold edge on the coin counter.' },
  { id: 'situation-b2', name: 'Situation level placeholder', spanish: 'Nivel de situación', price: 60, note: 'A placeholder for a future B2 or C1 situation. It does not open a level yet.' },
] as const;

export type ShopItemId = (typeof SHOP_ITEMS)[number]['id'];

export function exerciseCoins(percent: number): number {
  return percent >= 80 ? 15 : 10;
}

export function shopPrice(id: string): number | null {
  return SHOP_ITEMS.find((item) => item.id === id)?.price ?? null;
}
