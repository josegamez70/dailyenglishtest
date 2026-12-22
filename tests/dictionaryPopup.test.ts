import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the shared dictionary popup uses a distinct surface in every theme', () => {
  const popup = read('../components/DefinedText.tsx');
  const css = read('../dictionaryPopup.css');
  const index = read('../index.tsx');
  assert.match(popup, /lookup-popup/);
  assert.equal(popup.includes('bg-white'), false);
  assert.match(css, /\.lookup-popup \{[^}]*background:\s*#fff4cc/);
  assert.match(css, /html\.editorial-dark \.lookup-popup \{[^}]*background:\s*#3d4f1f/);
  assert.match(css, /html\[data-theme="retro95"\] \.lookup-popup \{[^}]*background:\s*#ffffcc/);
  assert.match(index, /dictionaryPopup\.css/);
  for (const file of [
    '../App.tsx',
    '../components/GrammarPage.tsx',
    '../components/VideoclubPage.tsx',
    '../components/SituationsPrototype.tsx',
    '../components/VocabularyPreview.tsx',
  ]) {
    assert.match(read(file), /DictionaryPopup/);
  }
});
