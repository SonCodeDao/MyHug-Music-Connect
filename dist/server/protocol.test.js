import test from 'node:test';
import assert from 'node:assert/strict';
import { validCommand } from './protocol.js';
test('accepts supported playback commands', () => { for (const command of ['play', 'pause', 'toggle', 'next', 'previous', 'mute'])
    assert.equal(validCommand({ command }), true); });
test('rejects arbitrary commands', () => assert.equal(validCommand({ command: 'shell', value: 'whoami' }), false));
test('rejects non-finite and negative seek values', () => { for (const value of [-1, NaN, Infinity])
    assert.equal(validCommand({ command: 'seek', value }), false); });
test('accepts bounded volume and rejects oversized volume', () => { assert.equal(validCommand({ command: 'volume', value: 75 }), true); assert.equal(validCommand({ command: 'volume', value: 101 }), false); });
