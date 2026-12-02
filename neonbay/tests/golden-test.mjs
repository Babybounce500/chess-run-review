// Sichert die Neon-Bay-Welt gegen unbeabsichtigte Änderungen beim Mehrstadt-Umbau.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createWorld } from '../src/world.js';
import { SEED } from '../src/config.js';

const expected = '5e1d72ddc4ef07449511315fc1585438a33aee875ff67d55b2dcb2c6bb2b5948';
const actual = createHash('sha256').update(JSON.stringify(createWorld(SEED))).digest('hex');

assert.equal(actual, expected, 'Die Neon-Bay-Welt hat sich verändert. Golden-Test erst nach expliziter Prüfung aktualisieren.');
console.log('Neon-Bay-Golden-Test bestanden (' + actual + ')');
