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
  assert.match(landings, /Cada día encontrarás un diálogo de la vida real adaptado a tu nivel \(B1, B2 o C1\)\. Escucha el audio, elige tus respuestas y revisa al final el vocabulario de la situación\./);
  assert.match(landings, /También puedes practicar con ejemplos de 12 categorías\. Al final verás cuántas de tus respuestas fueron las más naturales\./);
  assert.match(landings, /Lee la descripción de la misión, elige el modo TRAINING, CHALLENGE o EXPERT y practica el diálogo con audio\. Las situaciones diarias se añaden al día siguiente a su categoría\./);
  assert.match(landings, /Diálogos de la vida real de nivel B1, con audio y vocabulario, en los que eliges tus respuestas\./);
  assert.match(landings, /Diálogos de la vida real de nivel B2, con audio y vocabulario, en los que eliges tus respuestas\./);
  assert.match(landings, /Diálogos de la vida real de nivel C1, con audio y vocabulario, en los que eliges tus respuestas\./);
  assert.match(landings, /Quiero practicar Real Life Situations/);
  assert.match(landings, /<h1 className="mascot-header-copy text-left text-3xl font-bold leading-\[1\.1\] tracking-tight text-\[#172033\] dark:text-white sm:text-5xl">\s*Task packs\s*<\/h1>/);
  assert.match(landings, /Cada pack incluye un ejercicio de Reading, otro de Listening y otro de Grammar de tu nivel \(B1, B2 o C1\)\. Abre la tarjeta del pack para hacer las actividades\./);
  assert.match(landings, /Si tienes activado el correo diario, cada día a las 08:00 \(hora de Madrid\) recibirás “Your English for today” con tus Task packs y otros apartados, que puedes elegir en Profile\./);
  assert.match(landings, /En Tasks eliges si quieres recibir packs cada día o cada semana\. Con la opción diaria, puedes elegir entre 1 y 3 packs al día; con la semanal, recibes un pack\. Se conservan los packs de los últimos 5 días en los que se crearon packs\. Abrir un pack no consume lecciones\./);
  assert.match(landings, /Reading, Listening y Grammar de nivel B1\./);
  assert.match(landings, /Reading, Listening y Grammar de nivel B2\./);
  assert.match(landings, /Reading, Listening y Grammar de nivel C1\./);
  assert.match(landings, /Quiero practicar con Task packs/);
  assert.match(landings, /En Daily English Test practicas inglés\. No es una entidad oficial de certificación de B1, B2 o C1 y no expide certificados\./);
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
  assert.ok(situationsLanding.indexOf('Escucha el audio') < situationsLanding.indexOf('<SignInBox'));
  assert.ok(packsLanding.indexOf('Task packs') < packsLanding.indexOf('<SignInBox'));
  assert.ok(packsLanding.indexOf('Cada pack incluye un ejercicio de Reading') < packsLanding.indexOf('<SignInBox'));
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
