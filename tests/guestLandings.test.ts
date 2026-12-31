import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isAppReturnPath, returnPathAfterSignIn, signInReturnUrl } from '../returnPath.ts';
import { publicChallengeAlias } from '../dailyChallenge.ts';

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

test('signed-out /daily-challenge shows the Spanish challenge landing', () => {
  const app = read('../App.tsx');
  const landings = read('../components/GuestLandings.tsx');
  const signIn = read('../components/SignInBox.tsx');
  const challengePage = read('../components/DailyChallengePage.tsx');
  assert.match(app, /guestChallenge \? <DailyChallengeGuestLanding \/>/);
  assert.match(app, /path === '\/daily-challenge'/);
  assert.match(app, /if \(!account\.signedIn\) return signedOutPage;/);
  assert.match(app, /<DailyChallengePage /);
  assert.match(landings, /El reto de hoy/);
  assert.match(landings, /Reading, listening y grammar en tu nivel \(B1, B2 o C1\)\. Un solo intento puntuado\. Se renueva cada medianoche \(Madrid\)/);
  assert.match(landings, /El reloj empieza al elegir nivel\. El porcentaje y el tiempo van al marcador\./);
  assert.match(landings, /Quiero hacer el reto de hoy/);
  assert.match(landings, /Te enviamos un enlace para entrar\. Sin contraseña\. Gratis/);
  assert.match(landings, /No es un certificador oficial de B1, B2 o C1/);
  assert.match(landings, /loadPublicChallengeBoard/);
  assert.match(landings, /Todavía no hay resultados en el marcador de hoy/);
  assert.equal(landings.includes('El marcador de hoy no se puede mostrar sin iniciar sesión'), false);
  assert.match(app, /Modo oscuro/);
  assert.match(app, /SiteFooter locale=\{guestSpanish \? 'es' : 'en'\}/);
  assert.equal(landings.includes('demoRows'), false);
  assert.equal(landings.includes('Fictitious'), false);
  assert.match(signIn, /signInReturnUrl\(window\.location\)/);
  assert.match(signIn, /We'll email you a sign-in link\. No password needed\./);
  assert.match(challengePage, /Daily challenge/);
});

test('a signed-out situations or task-packs visit can return after the magic link', () => {
  assert.equal(isAppReturnPath('/situations'), true);
  assert.equal(isAppReturnPath('/situations/'), true);
  assert.equal(returnPathAfterSignIn('/situations', '/'), '/situations');
  assert.equal(returnPathAfterSignIn('/situations', '/situations'), null);
  assert.equal(returnPathAfterSignIn('https://evil.example/situations', '/'), null);
  assert.equal(signInReturnUrl({
    origin: 'https://dailyenglishtest.es',
    pathname: '/situations',
    search: '',
  }), 'https://dailyenglishtest.es/situations');
  assert.equal(isAppReturnPath('/task-packs'), true);
  assert.equal(returnPathAfterSignIn('/task-packs', '/'), '/task-packs');
  assert.equal(signInReturnUrl({
    origin: 'https://dailyenglishtest.es',
    pathname: '/task-packs',
    search: '',
  }), 'https://dailyenglishtest.es/task-packs');
});

test('signed-out /situations and /task-packs show Spanish guest landings before the email field', () => {
  const app = read('../App.tsx');
  const landings = read('../components/GuestLandings.tsx');
  const situationsPage = read('../components/SituationsPrototype.tsx');
  const packsPage = read('../components/TasksPage.tsx');
  assert.match(app, /guestSituations \? <SituationsGuestLanding \/>/);
  assert.match(app, /guestPacks \? <TaskPacksGuestLanding \/>/);
  assert.match(app, /path === '\/situations'/);
  assert.match(app, /isTaskPacksPath\(path\)/);
  assert.match(app, /if \(!account\.signedIn\) return signedOutPage;/);
  assert.match(app, /<SituationsPage \/>/);
  assert.match(app, /<TasksPage/);
  assert.match(landings, /export function SituationsGuestLanding/);
  assert.match(landings, /export function TaskPacksGuestLanding/);
  assert.match(landings, /Real Life Situations/);
  assert.match(landings, /Cada día hay un diálogo de la vida real en tu nivel \(B1, B2 o C1\)\. Escuchas el audio, eliges tus respuestas y practicas el vocabulario de la visita\./);
  assert.match(landings, /También puedes abrir las 12 categorías de ejemplo\. Al terminar ves cuántas respuestas fueron las más claras\./);
  assert.match(landings, /Abres el briefing, eliges TRAINING, CHALLENGE o EXPERT, y practicas el diálogo con audio\./);
  assert.match(landings, /Quiero practicar Real Life Situations/);
  assert.match(landings, /<h1 className="mascot-header-copy text-left text-3xl font-bold leading-\[1\.1\] tracking-tight text-\[#172033\] dark:text-white sm:text-5xl">\s*Task packs\s*<\/h1>/);
  assert.match(landings, /Cada pack trae Reading, Listening y Grammar en tu nivel \(B1, B2 o C1\)\. Si activas el correo, te llega un aviso cuando hay un pack nuevo\./);
  assert.match(landings, /Abres la tarjeta del pack y haces las actividades\. Vocabulary builder aparece cuando está activado\./);
  assert.match(landings, /Se conservan los packs de los últimos 5 días\. Abrir un pack no gasta otra lección\./);
  assert.match(landings, /Quiero abrir Task packs/);
  assert.match(landings, /Te enviamos un enlace para entrar\. Sin contraseña\./);
  assert.match(landings, /cassie-saludo/);
  assert.equal(landings.includes('ping-y-pong'), false);
  assert.equal(landings.includes('Ping'), false);
  assert.equal(landings.includes('Pong'), false);
  assert.match(situationsPage, /Real Life Situations/);
  assert.match(packsPage, /Task packs/);
  const situationsLanding = landings.slice(landings.indexOf('export function SituationsGuestLanding'));
  const packsLanding = landings.slice(landings.indexOf('export function TaskPacksGuestLanding'));
  assert.ok(situationsLanding.indexOf('Real Life Situations') < situationsLanding.indexOf('<SignInBox'));
  assert.ok(situationsLanding.indexOf('Escuchas el audio') < situationsLanding.indexOf('<SignInBox'));
  assert.ok(packsLanding.indexOf('Task packs') < packsLanding.indexOf('<SignInBox'));
  assert.ok(packsLanding.indexOf('Cada pack trae Reading') < packsLanding.indexOf('<SignInBox'));
});

test('the signed-in challenge board stays closed to anonymous database callers', () => {
  const sql = read('../supabase/migrations/20261203_public_display_name.sql');
  assert.match(sql, /revoke all on function public\.daily_challenge_board\(text\) from public, anon;/);
  assert.match(sql, /grant execute on function public\.daily_challenge_board\(text\) to authenticated;/);
  assert.match(sql, /if me is null or p_level not in \('B1', 'B2', 'C1'\) then/);
});

test('a public challenge alias never uses an email', () => {
  assert.equal(publicChallengeAlias({ scoreboardAlias: 'Marta', displayName: 'Other', userId: 'abcd1234-0000-0000-0000-000000000000' }), 'Marta');
  assert.equal(publicChallengeAlias({ scoreboardAlias: 'marta@example.com', displayName: 'Luis', userId: 'abcd1234-0000-0000-0000-000000000000' }), 'Luis');
  assert.equal(publicChallengeAlias({ scoreboardAlias: '', displayName: 'luis@example.com', userId: 'abcd1234-0000-0000-0000-000000000000' }), 'Learner ABCD');
});

test('the guest landing reads today\'s public challenge board without emails', () => {
  const api = read('../api/daily-challenge-board.ts');
  const client = read('../dailyChallengeClient.ts');
  const footer = read('../components/LegalPages.tsx');
  assert.match(api, /path: '\/api\/daily-challenge-board'/);
  assert.match(api, /todayMadrid\(\)/);
  assert.match(api, /publicChallengeAlias/);
  assert.match(api, /academy_members/);
  assert.equal(api.includes('email'), false);
  assert.match(client, /\/api\/daily-challenge-board\?level=/);
  assert.match(footer, /Para estudiantes/);
  assert.match(footer, /For learners/);
});
