import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COFFEE_PRICE, COIN_CAP, exerciseCoins, shopPrice } from '../coinRules.ts';

test('exercise coins pay 10, or 15 from 80 percent, and the shop prices stay fixed', () => {
  assert.equal(exerciseCoins(79), 10);
  assert.equal(exerciseCoins(80), 15);
  assert.equal(COIN_CAP, 150);
  assert.equal(COFFEE_PRICE, 8);
  assert.equal(shopPrice('streak-protector'), 40);
  assert.equal(shopPrice('situation-b2'), 60);
  assert.equal(shopPrice('missing'), null);
  const sql = readFileSync(new URL('../supabase/migrations/20261218_det_coins.sql', import.meta.url), 'utf8');
  assert.match(sql, /security definer/);
  assert.match(sql, /grant execute on function public\.award_coins/);
  assert.match(sql, /revoke all on public\.coin_ledger from public, anon, authenticated/);
  assert.equal(sql.includes('alter table public.test_results'), false);
  assert.equal(sql.includes('alter table public.saved_vocabulary'), false);
  assert.equal(sql.includes('ilimitado'), false);
  const page = readFileSync(new URL('../components/CoinsPage.tsx', import.meta.url), 'utf8');
  assert.match(page, /The coin book is not open yet/);
  assert.match(page, /cannot be bought/);
  assert.equal(page.includes('ilimitado'), false);
  const shell = readFileSync(new URL('../components/AppShell.tsx', import.meta.url), 'utf8');
  assert.match(shell, /CoinCounter/);
  assert.match(shell, /email && <CoinCounter/);
});
