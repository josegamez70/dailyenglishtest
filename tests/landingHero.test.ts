import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('signed-out landing hero matches the Open Graph brand composition', () => {
  const landing = read('../components/Landing.tsx');
  const css = read('../landing.css');
  const index = read('../index.tsx');
  const app = read('../App.tsx');

  assert.match(landing, /src="\/logo-det-512\.webp"/);
  assert.match(landing, /className="landing-hero-logo"/);
  assert.match(landing, /cassie-saludo/);
  assert.match(landing, /loading="eager"/);
  assert.match(landing, /landing-hero-cassie/);
  assert.match(landing, /Practice <span className="landing-hero-accent">English<\/span> every day/);
  assert.equal(landing.includes('Your English at your own pace'), false);
  assert.match(landing, /B1 · B2 · C1/);
  assert.match(landing, /It is not an official exam board, and it does not guarantee a higher score/);
  const copy = read('../firstContactCopy.ts');
  assert.match(landing, /locale=\{locale\}/);
  assert.match(copy, /Te enviamos un enlace para entrar\. Sin contraseña\./);
  assert.match(copy, /submit: 'Enviar enlace'/);
  assert.match(copy, /placeholder: 'tu correo'/);
  assert.equal(landing.includes('submitLabel="Send link"'), false);
  assert.match(landing, /'\/videoclub'/);
  assert.match(landing, /'\/it\/videoclub'/);
  assert.match(landing, /href="\/academy-sign-in"/);
  assert.equal(landing.includes('ping-y-pong'), false);
  assert.equal((landing.match(/cassie-saludo/g) ?? []).length, 1);

  assert.match(index, /import '\.\/landing\.css'/);
  assert.match(css, /object-fit:\s*contain/);
  assert.match(css, /#2563eb/);
  assert.match(css, /#60a5fa/);
  assert.match(css, /#e11d48/);
  assert.match(css, /#0b1224/);
  assert.match(css, /#16264d/);
  assert.match(css, /html\.editorial-dark \.landing-hero/);
  assert.match(css, /html\[data-theme="retro95"\] \.landing-hero/);
  assert.match(css, /html\[data-theme="retro95"\] \.landing-hero-cta form[\s\S]*background:\s*#c0c0c0/);
  assert.match(css, /landing-hero-bar/);
  assert.match(css, /@media \(min-width:\s*640px\)[\s\S]*\.landing-hero-cta form[\s\S]*max-width:\s*480px/);
  assert.match(css, /\.landing-hero-cta form \{[\s\S]*max-width:\s*none/);
  assert.match(app, /guestLocalized \? 'max-w-2xl md:max-w-3xl' : 'max-w-5xl'/);
});
