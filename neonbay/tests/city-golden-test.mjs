import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { CITIES } from '../src/cities/index.js';
import { createWorld } from '../src/world.js';

const expected = {
  kronhafen: '5869f8300409eecebe9479ae5fca1262d637047d9cb2a190a99f6a1d5c803a9c',
  solseco: 'c92bcdc76abd57b3ab44bc172af472fe388e9013be10e7c1ec3e74bbcfd1e403'
};

for (const id of Object.keys(expected)) {
  const actual = createHash('sha256')
    .update(JSON.stringify(createWorld(CITIES[id])))
    .digest('hex');
  assert.equal(actual, expected[id], `${id}: Weltgeometrie oder Schilder haben sich verändert.`);
  console.log(`${CITIES[id].name}-Prüfsumme bestanden (${actual})`);
}
