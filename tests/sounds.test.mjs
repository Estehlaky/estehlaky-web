import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChime, setSoundsEnabled } from '../src/features/updates/sounds.ts';

test('alert tones skip blocked audio, duplicates, bursts and muted playback', t => {
  const played = [];
  let now = 0;
  const previous = globalThis.AudioContext;
  t.after(() => {
    if (previous) globalThis.AudioContext = previous;
    else delete globalThis.AudioContext;
  });
  const play = createChime();
  assert.doesNotThrow(() => play('message', 'before-gesture'));
  globalThis.AudioContext = class {
    state = 'running';
    get currentTime() { return now; }
    createOscillator() {
      return {
        frequency: {}, connect: node => node, stop() {},
        start() { played.push(this.frequency.value); },
      };
    }
    createGain() {
      return { connect() {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } };
    }
  };
  setSoundsEnabled(true);
  play('message', 'first');
  play('message', 'burst');
  play('notification', 'first');
  now = 5;
  play('message', 'first');
  play('notification', 'first');
  play('notification', undefined);
  setSoundsEnabled(false);
  play('message', 'muted');
  setSoundsEnabled(true);
  play('message', 'muted');
  assert.deepEqual(played, [740, 523, 784]);
  play('message', 'next');
  assert.equal(played.length, 4);
});
