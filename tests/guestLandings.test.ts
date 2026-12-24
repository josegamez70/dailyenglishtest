import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isAppReturnPath, returnPathAfterSignIn, signInReturnUrl } from '../returnPath.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('a signed-out daily challenge visit can return after the magic link', () => {
  assert.equal(isAppReturnPath('/daily-challenge'), true);
  assert.equal(isAppReturnPath('/daily-challenge/'), true);
  assert.equal(returnPathAfterSignIn('/daily-challenge', '/'), '/daily-challenge');
  assert.equal(returnPathAfterSignIn('/daily-challenge', '/daily-challenge'), null);
  assert.equal(returnPathAfterSignIn('https://evil.example/daily-challenge', '/'), null);
  assert.equal(signInReturnUrl({
    origin: 'https://dailyenglishtest.es',
    pathname: '/daily-challenge',
    search: '',
  }), 'https://dailyenglishtest.es/daily-challenge');
});

test('signed-out /daily-challenge shows the Spanish challenge landing and leaves task packs alone', () => {
  const app = read('../App.tsx');
  const landings = read('../components/GuestLandings.tsx');
  const signIn = read('../components/SignInBox.tsx');
  const challengePage = read('../components/DailyChallengePage.tsx');
  assert.match(app, /guestChallenge \? <DailyChallengeGuestLanding \/> : <Landing \/>/);
  assert.match(app, /path === '\/daily-challenge'/);
  assert.equal(app.includes('TaskPacksGuestLanding'), false);
  assert.equal(app.includes('guestPacks'), false);
  assert.match(app, /if \(!account\.signedIn\) return signedOutPage;/);
  assert.match(app, /<DailyChallengePage /);
  assert.match(landings, /El reto de hoy/);
  assert.match(landings, /Reading, listening y grammar en tu nivel \(B1, B2 o C1\)\. Un solo intento puntuado\. Se renueva cada medianoche \(Madrid\)/);
  assert.match(landings, /El reloj empieza al elegir nivel\. El porcentaje y el tiempo van al marcador\./);
  assert.match(landings, /Quiero hacer el reto de hoy/);
  assert.match(landings, /Te enviamos un enlace para entrar\. Sin contraseña\. Gratis/);
  assert.match(landings, /No es un certificador oficial de B1, B2 o C1/);
  assert.match(landings, /El marcador de hoy no se puede mostrar sin iniciar sesión/);
  assert.equal(landings.includes('TaskPacksGuestLanding'), false);
  assert.equal(landings.includes('Packs de tareas'), false);
  assert.equal(landings.includes('demoRows'), false);
  assert.equal(landings.includes('Fictitious'), false);
  assert.match(signIn, /signInReturnUrl\(window\.location\)/);
  assert.match(signIn, /We'll email you a sign-in link\. No password needed\./);
  assert.match(challengePage, /Daily challenge/);
});

test('the public challenge board stays closed to signed-out visitors', () => {
  const sql = read('../supabase/migrations/20261203_public_display_name.sql');
  assert.match(sql, /revoke all on function public\.daily_challenge_board\(text\) from public, anon;/);
  assert.match(sql, /grant execute on function public\.daily_challenge_board\(text\) to authenticated;/);
  assert.match(sql, /if me is null or p_level not in \('B1', 'B2', 'C1'\) then/);
});
