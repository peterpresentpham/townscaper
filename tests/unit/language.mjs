// Every text that index.html asks for exists in every language, and no Vietnamese is left in the code.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { LANGUAGES } from '../../src/ui/words.ts';

const page = readFileSync('index.html', 'utf8');
const asked = new Set([...page.matchAll(/data-(?:text|title|label)="(\w+)"/g)].map((m) => m[1]));
// ui.ts picks this one on touch screens.
asked.add('hintTouch');
const [first, ...others] = Object.values(LANGUAGES);
assert.deepEqual([...asked].sort(), Object.keys(first.page).sort());
for (const words of others) {
  assert.equal(words.colours.length, first.colours.length);
  assert.equal(words.birds.names.length, first.birds.names.length);
}
// TypeScript cannot see an empty or a forgotten translation.
(function check(words) {
  for (const value of Object.values(words))
    if (typeof value === 'object') check(value);
    else assert.ok(value);
})(LANGUAGES);

const accented = /['"`][^'"`]*[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ][^'"`]*['"`]/iu;
// The gallery is a workbench for developers, not part of the game.
const skipped = /words\.ts$|gallery\.ts$|pieces\.ts$/;
for (const file of globSync('src/**/*.ts'))
  if (!skipped.test(file))
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, n) => {
        const code = line.replace(/\/\/.*|\/?\*.*/, '');
        assert.ok(
          !accented.test(code) || code.includes('new Error'),
          `${file}:${n + 1} belongs in words.ts: ${line.trim()}`,
        );
      });
console.log(`${asked.size} page texts in ${Object.keys(LANGUAGES).length} languages passed.`);
