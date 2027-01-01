import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { firstContactCopy, PAGE_META } from '../firstContactCopy.ts';
import { rewriteItalianHtml } from '../italianHtml.ts';
import {
  isItalianPath,
  italianPathFor,
  localeFromSearch,
  persistVisitLocale,
  rememberSignInLocale,
  resolveUiLocale,
  signInReturnLocale,
  stripLocalePrefix,
  UI_LOCALE_KEY,
  withLocaleReturnUrl,
} from '../locale.ts';
import { dailyDigestMessage, sampleDailyDigest } from '../dailyDigest.ts';
import { isAppReturnPath, isTaskPacksPath, returnPathAfterSignIn, signInReturnUrl } from '../returnPath.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Italian paths strip to the same app sections as the Spanish URLs', () => {
  assert.equal(isItalianPath('/it'), true);
  assert.equal(isItalianPath('/it/daily-challenge'), true);
  assert.equal(isItalianPath('/daily-challenge'), false);
  assert.equal(stripLocalePrefix('/it'), '/');
  assert.equal(stripLocalePrefix('/it/situations'), '/situations');
  assert.equal(stripLocalePrefix('/daily-challenge'), '/daily-challenge');
  assert.equal(italianPathFor('/'), '/it');
  assert.equal(italianPathFor('/task-packs'), '/it/task-packs');
});

test('a visitor who starts on /it keeps Italian through the magic-link return', () => {
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: localStorage, configurable: true });

  assert.equal(persistVisitLocale('/it', ''), 'it');
  assert.equal(store.get(UI_LOCALE_KEY), 'it');
  assert.equal(resolveUiLocale({ pathname: '/it', search: '?locale=it', stored: 'it' }), 'it');
  assert.equal(resolveUiLocale({ pathname: '/', search: '?locale=it', stored: 'it' }), 'it');
  assert.equal(resolveUiLocale({ pathname: '/daily-challenge', stored: null }), 'es');
  assert.equal(localeFromSearch('?locale=it'), 'it');
  assert.equal(
    withLocaleReturnUrl('https://dailyenglishtest.es/it/daily-challenge', 'it'),
    'https://dailyenglishtest.es/it/daily-challenge?locale=it',
  );
  assert.equal(
    withLocaleReturnUrl('https://dailyenglishtest.es/daily-challenge', 'es'),
    'https://dailyenglishtest.es/daily-challenge?locale=es',
  );
  assert.equal(
    withLocaleReturnUrl('https://dailyenglishtest.es/vocabulary', 'en'),
    'https://dailyenglishtest.es/vocabulary',
  );
});

test('an /it visit then a Spanish signup stays Spanish, and /vocabulary does not stamp locale=it', () => {
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: localStorage, configurable: true });

  assert.equal(persistVisitLocale('/it', ''), 'it');
  assert.equal(store.get(UI_LOCALE_KEY), 'it');
  assert.equal(persistVisitLocale('/', ''), 'es');
  assert.equal(store.get(UI_LOCALE_KEY), 'es');
  assert.equal(resolveUiLocale({ pathname: '/', stored: store.get(UI_LOCALE_KEY) }), 'es');
  assert.equal(firstContactCopy(resolveUiLocale({ pathname: '/', stored: 'es' })).username.title, 'Elige tu nombre de usuario');
  assert.equal(persistVisitLocale('/daily-challenge', ''), 'es');
  assert.equal(persistVisitLocale('/situations', ''), 'es');
  assert.equal(persistVisitLocale('/task-packs', ''), 'es');
  assert.equal(persistVisitLocale('/videoclub', ''), 'es');

  persistVisitLocale('/it', '');
  assert.equal(store.get(UI_LOCALE_KEY), 'it');
  assert.equal(signInReturnLocale('en'), 'en');
  assert.equal(
    withLocaleReturnUrl('https://dailyenglishtest.es/vocabulary', signInReturnLocale('en')),
    'https://dailyenglishtest.es/vocabulary',
  );
  const signIn = read('../components/SignInBox.tsx');
  assert.equal(signIn.includes('currentUiLocale'), false);
  assert.match(signIn, /signInReturnLocale\(locale\)/);
  assert.match(signIn, /rememberSignInLocale\(locale\)/);
  assert.match(read('../App.tsx'), /<SignInBox \/>/);
});

test('an English in-app sign-in after /it resets stored locale so onboarding stays Spanish', () => {
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: localStorage, configurable: true });

  persistVisitLocale('/it', '');
  assert.equal(store.get(UI_LOCALE_KEY), 'it');
  assert.equal(rememberSignInLocale('en'), 'es');
  assert.equal(store.get(UI_LOCALE_KEY), 'es');
  assert.equal(resolveUiLocale({ pathname: '/vocabulary', stored: store.get(UI_LOCALE_KEY) }), 'es');
  assert.equal(firstContactCopy('es').username.title, 'Elige tu nombre de usuario');
  persistVisitLocale('/it', '');
  assert.equal(rememberSignInLocale('it'), 'it');
  assert.equal(store.get(UI_LOCALE_KEY), 'it');
  assert.match(read('../components/AcademyEntryPage.tsx'), /<SignInBox submitLabel="Send academy link"/);
});

test('Italian guest routes can return after the magic link', () => {
  assert.equal(isAppReturnPath('/it/daily-challenge'), true);
  assert.equal(isAppReturnPath('/it/situations'), true);
  assert.equal(isAppReturnPath('/it/task-packs'), true);
  assert.equal(isTaskPacksPath('/it/task-packs'), true);
  assert.equal(returnPathAfterSignIn('/it/daily-challenge', '/'), '/it/daily-challenge');
  assert.equal(signInReturnUrl({
    origin: 'https://dailyenglishtest.es',
    pathname: '/it/situations',
    search: '',
  }), 'https://dailyenglishtest.es/it/situations');
});

test('Italian first-contact copy stays informal and does not add claims', () => {
  const it = firstContactCopy('it');
  const es = firstContactCopy('es');
  assert.equal(es.challenge.heading, 'El reto de hoy');
  assert.equal(it.challenge.heading, 'La sfida di oggi');
  assert.match(it.home.hint, /Senza password/);
  assert.equal(it.home.submit, 'Invia il link');
  assert.equal(it.home.placeholder, 'la tua email');
  assert.match(it.signIn.sent, /Controlla la tua email/);
  assert.equal(it.username.title, 'Scegli il tuo nome utente');
  assert.equal(it.level.title, 'Scegli il tuo livello di inglese');
  assert.equal(it.welcome.start, 'Inizia');
  assert.equal(it.welcome.skip, 'Salta');
  assert.equal(it.welcome.title, 'Ti diamo il benvenuto');
  assert.equal(it.challenge.boardLead.includes('spareggia'), false);
  assert.match(it.challenge.boardLead, /A parità di percentuale, vince chi ha impiegato meno tempo\./);
  assert.match(it.situations.lead, /dialogo di vita quotidiana/);
  assert.equal(it.situations.how.includes('pratica il dialogo'), false);
  assert.match(it.situations.how, /ascolta il dialogo e rispondi/);
  assert.match(it.level.lead, /Il tuo inglese di oggi/);
  assert.equal(it.level.lead.includes('Puoi spegnerla'), false);
  assert.match(it.level.lead, /Puoi disattivarla da Profile, nella sezione Daily email/);
  assert.equal(it.videoclub.how, it.videoclub.lead);
  assert.equal(it.situations.lead.includes('vita reale'), false);
  assert.match(it.challenge.disclaimer, /Non è un ente certificatore ufficiale/);
  assert.match(it.situationsDisclaimer, /non rilascia certificati/);
  assert.equal(it.challenge.lead.includes('garant'), false);
  assert.match(PAGE_META.it.home.title, /Pratica di reading e listening/);
  assert.match(PAGE_META.it.home.description, /Gratis per ora/);
  assert.equal(PAGE_META.it.home.description.includes('garant'), false);
});

test('the app serves Italian guest routes and keeps Spanish URLs', () => {
  const app = read('../App.tsx');
  const toml = read('../netlify.toml');
  const sitemap = read('../public/sitemap.xml');
  const landing = read('../components/Landing.tsx');
  const landings = read('../components/GuestLandings.tsx');
  const signIn = read('../components/SignInBox.tsx');
  const username = read('../components/UsernameGate.tsx');
  const level = read('../components/LevelGate.tsx');
  const welcome = read('../components/WelcomeGuide.tsx');
  const footer = read('../components/LegalPages.tsx');
  const head = read('../localeHead.ts');

  assert.match(app, /stripLocalePrefix/);
  assert.match(app, /path === '\/it'/);
  assert.match(app, /VideoclubGuestLanding/);
  assert.match(app, /DailyChallengeGuestLanding locale=\{landingLocale\}/);
  assert.match(app, /UsernameGate locale=\{uiLocale\}/);
  assert.match(app, /LevelGate/);
  assert.match(app, /WelcomeGuide/);
  assert.match(app, /routePath === '\/daily-challenge'/);
  assert.match(app, /routePath === '\/videoclub' && !account.signedIn && !isItalianPath\(path\)/);
  assert.match(toml, /from = "\/it"/);
  assert.match(toml, /from = "\/it\/daily-challenge"/);
  assert.match(toml, /from = "\/it\/situations"/);
  assert.match(toml, /from = "\/it\/task-packs"/);
  assert.match(toml, /from = "\/it\/videoclub"/);
  assert.match(toml, /from = "\/daily-challenge"/);
  assert.match(sitemap, /https:\/\/dailyenglishtest.es\/it/);
  assert.match(landing, /Practice <span className="landing-hero-accent">English<\/span> every day/);
  assert.match(landings, /cassie-saludo/);
  assert.match(landings, /export function VideoclubGuestLanding/);
  assert.match(signIn, /withLocaleReturnUrl/);
  assert.match(username, /firstContactCopy/);
  assert.match(level, /firstContactCopy/);
  assert.match(welcome, /firstContactCopy/);
  assert.match(footer, /legalHref\('legal', locale\)/);
  assert.match(footer, /legalHref\('privacy', locale\)/);
  assert.match(footer, /legalHref\('terms', locale\)/);
  assert.match(read('../components/ItalianLegalPages.tsx'), /In caso di discrepanza prevale la versione inglese/);
  assert.match(read('../components/ItalianLegalPages.tsx'), /1 gennaio 2027/);
  assert.match(read('../components/LegalPages.tsx'), /1 January 2027/);
  assert.match(read('../components/LegalPages.tsx'), /interface language preference/);
  assert.match(read('../components/ItalianLegalPages.tsx'), /53681665X/);
  assert.match(toml, /from = "\/it\/legal"/);
  assert.match(sitemap, /https:\/\/dailyenglishtest.es\/it\/privacy/);
  assert.match(head, /hreflang/);
  assert.match(head, /it_IT/);
  assert.match(head, /og:locale/);
  assert.match(toml, /function = "italian-locale"/);
});

test('the Italian HTML rewrite puts title, description, og locale and hreflang in the raw shell', () => {
  const shell = read('../index.html');
  const html = rewriteItalianHtml(shell, '/it');
  assert.match(html, /<html lang="it"/);
  assert.match(html, /<title>Daily English Test – Pratica di reading e listening in inglese<\/title>/);
  assert.match(html, /property="og:locale" content="it_IT"/);
  assert.match(html, /hreflang="es" href="https:\/\/dailyenglishtest.es\/"/);
  assert.match(html, /hreflang="it" href="https:\/\/dailyenglishtest.es\/it"/);
  assert.equal(rewriteItalianHtml(shell, '/').includes('Pratica di reading'), false);
  const challenge = rewriteItalianHtml(shell, '/it/daily-challenge');
  assert.match(challenge, /La sfida di oggi · Daily English Test/);
  assert.match(challenge, /hreflang="it" href="https:\/\/dailyenglishtest.es\/it\/daily-challenge"/);
  const legal = rewriteItalianHtml(shell, '/it/privacy');
  assert.match(legal, /hreflang="en" href="https:\/\/dailyenglishtest.es\/privacy"/);
  assert.equal(legal.includes('hreflang="es" href="https://dailyenglishtest.es/privacy"'), false);
});

test('Italian digest chrome changes only for ui_locale it, and English stays the same', () => {
  const english = dailyDigestMessage(sampleDailyDigest());
  const again = dailyDigestMessage({ ...sampleDailyDigest(), uiLocale: null });
  const spanish = dailyDigestMessage({ ...sampleDailyDigest(), uiLocale: 'es' });
  assert.equal(again.html, english.html);
  assert.equal(spanish.html, english.html);
  assert.equal(english.subject, 'Your English for today');
  const italian = dailyDigestMessage({ ...sampleDailyDigest(), uiLocale: 'it' });
  assert.equal(italian.subject, 'Il tuo inglese di oggi');
  assert.match(italian.html, /Disiscriviti dall'email giornaliera/);
  assert.match(italian.html, /Scegli cosa ricevere/);
  assert.match(italian.html, /lang="it"/);
  assert.match(italian.html, /Reading:/);
  assert.match(italian.html, /6 esercizi/);
  assert.match(italian.html, /VHS Video Club è una raccolta rétro/);
  assert.equal(italian.html.includes('Unsubscribe from the daily email'), false);
  const migration = read('../supabase/migrations/20270101_profile_ui_locale.sql');
  assert.match(migration, /add column if not exists ui_locale text/);
  assert.match(migration, /ui_locale in \('es', 'it'\)/);
  const confirmation = read('../supabase/templates/confirmation.html');
  const magic = read('../supabase/templates/magic-link.html');
  assert.match(confirmation, /\{\{ else \}\}<h2>Welcome to Daily English Test<\/h2><p>Click the button below to sign in\. This link works once and expires in 1 hour\.<\/p><p><a href="\{\{ \.ConfirmationURL \}\}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none">Confirm and sign in<\/a><\/p><p>If you did not ask for this, you can ignore this email\.<\/p>\{\{ end \}\}/);
  assert.match(magic, /\{\{ else \}\}<h2>Sign in to Daily English Test<\/h2><p>Click the button below to sign in\. This link works once and expires in 1 hour\.<\/p><p><a href="\{\{ \.ConfirmationURL \}\}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none">Sign in<\/a><\/p><p>If you did not ask for this, you can ignore this email\.<\/p>\{\{ end \}\}/);
  assert.match(read('../supabase/templates/confirmation.subject.txt'), /Confirm your email for Daily English Test/);
  assert.match(read('../supabase/templates/magic-link.subject.txt'), /Your sign-in link for Daily English Test/);
  assert.match(read('../auth.ts'), /data: \{ locale \}/);
});

test('Spanish first-contact strings stay in the copy table', () => {
  const copy = read('../firstContactCopy.ts');
  assert.match(copy, /El reto de hoy/);
  assert.match(copy, /Te enviamos un enlace para entrar\. Sin contraseña\./);
  assert.match(copy, /Enviar enlace/);
  assert.match(copy, /tu correo/);
  assert.match(copy, /Revisa tu email: te hemos enviado el enlace para entrar\./);
  assert.match(copy, /Elige tu nombre de usuario/);
  assert.match(copy, /Elige tu nivel de inglés/);
  assert.match(copy, /Empezar/);
  assert.match(copy, /Saltar/);
  assert.match(copy, /Aviso legal/);
});
