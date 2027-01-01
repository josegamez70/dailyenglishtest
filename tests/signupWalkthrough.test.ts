import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('home keeps the English headline and puts the first email step in Spanish', () => {
  const landing = read('../components/Landing.tsx');
  const signIn = read('../components/SignInBox.tsx');
  const guest = read('../components/GuestLandings.tsx');
  assert.match(landing, /Practice <span className="landing-hero-accent">English<\/span> every day/);
  assert.match(landing, /locale="es"/);
  assert.match(landing, /hint="Te enviamos un enlace para entrar\. Sin contraseña\."/);
  assert.match(landing, /submitLabel="Enviar enlace"/);
  assert.match(landing, /placeholder="tu correo"/);
  assert.match(signIn, /Revisa tu email: te hemos enviado el enlace para entrar\./);
  assert.match(signIn, /Check your email for your sign-in link\./);
  assert.match(guest, /Te enviamos un enlace para entrar\. Sin contraseña\./);
  assert.equal(guest.includes('Enviar enlace'), false);
});

test('username and level onboarding are Spanish and show the DET logo', () => {
  const username = read('../components/UsernameGate.tsx');
  const level = read('../components/LevelGate.tsx');
  const brand = read('../components/OnboardingBrand.tsx');
  assert.match(brand, /logo-det-512\.webp/);
  assert.match(username, /OnboardingBrand/);
  assert.match(level, /OnboardingBrand/);
  assert.match(username, /Elige tu nombre de usuario/);
  assert.match(username, /Guardar nombre de usuario/);
  assert.match(username, /Ese nombre de usuario está disponible\./);
  assert.match(username, /Ese nombre de usuario ya está ocupado\./);
  assert.match(level, /Elige tu nivel de inglés/);
  assert.match(level, /Guardar nivel/);
  assert.match(level, /Puedes apagarlo en Profile, en Daily email/);
  assert.equal(username.includes('Choose your username'), false);
  assert.equal(level.includes('Choose your English level'), false);
  assert.equal(level.includes('turn the daily email off on Tasks'), false);
});

test('Empezar starts a Reading at the chosen level with Daily Life, and Saltar opens setup', () => {
  const app = read('../App.tsx');
  const welcome = read('../components/WelcomeGuide.tsx');
  assert.match(welcome, /Elige Reading, Listening o Grammar\./);
  assert.match(welcome, /Toca las palabras del texto para aprenderlas\./);
  assert.match(welcome, /Repásalas en Vocabulary y en Task packs\./);
  assert.equal(welcome.includes('Elige Reading o Listening.'), false);
  assert.match(app, /topic: 'daily life'/);
  assert.match(app, /cefrToLessonLevel\(account\.defaultLevel \|\| current\.level\)/);
  assert.match(app, /config\.topic !== 'daily life'/);
  assert.match(app, /welcomeStartRef\.current = false;\s*void handleGenerate\(\);/);
  assert.match(app, /onSkip=\{\(\) => \{\s*rememberWelcome\(account\.userId\);\s*setWelcomeHidden\(true\);/);
  assert.equal(app.includes("level: 'beginner', topic: WILDCARD_TOPIC"), false);
  assert.equal(app.includes("config.level !== 'beginner' || config.topic !== 'daily life'"), false);
});

test('Tasks email toggle still controls the unified daily email and says so', () => {
  const tasks = read('../components/TasksPage.tsx');
  const digest = read('../dailyDigest.ts');
  assert.match(tasks, /Daily email/);
  assert.match(tasks, /Your English for today/);
  assert.match(tasks, /08:00 Madrid/);
  assert.match(tasks, /Profile/);
  assert.match(tasks, /emailReminders: !current\.emailReminders/);
  assert.equal(tasks.includes('A message when a new pack is ready'), false);
  assert.match(digest, /if \(person\.emailReminders === false\) return false;/);
});

test('practice setup keeps Start Learning on screen and shows a preparing state', () => {
  const configurator = read('../components/Configurator.tsx');
  const css = read('../phase2.css');
  const loader = read('../components/Loader.tsx');
  const app = read('../App.tsx');
  assert.match(configurator, /config-start-bar/);
  assert.match(configurator, /Start Learning/);
  assert.match(css, /\.config-start-bar[\s\S]*position:\s*sticky/);
  assert.match(css, /\.config-start-spacer/);
  assert.match(css, /--config-start-bar-height:\s*calc\(4\.35rem \+ env\(safe-area-inset-bottom/);
  assert.match(css, /\.config-setup[\s\S]*padding-bottom:\s*var\(--config-start-bar-height\)/);
  assert.match(css, /scroll-padding-bottom:\s*var\(--config-start-bar-height\)/);
  assert.match(app, /config-setup/);
  assert.match(loader, /Preparing your text…/);
  assert.match(loader, /loadingMascotId\(practiceType, format\)/);
  assert.match(app, /Preparing your text…/);
  assert.match(app, /<Loader/);
});
