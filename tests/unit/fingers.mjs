// A tap goes to what most of the fingertip lies on, and to its middle when in doubt.
import assert from 'node:assert/strict';
import { slopOf, underFinger } from '../../src/ui/fingers.ts';

const at = { clientX: 100, clientY: 100 },
  same = (found) => found;
const tap = (find) => underFinger(at, find, same);
assert.equal(
  tap(() => null),
  null,
);
assert.equal(
  tap(() => 'wall'),
  'wall',
);
// The middle falls into a narrow gap, most of the finger does not.
assert.equal(
  tap(({ clientY }) => (Math.abs(clientY - 100) > 2 ? 'roof' : 'sea')),
  'roof',
);
// Half and half: the middle decides.
assert.equal(
  tap(({ clientX }) => (clientX <= 100 ? 'left' : 'right')),
  'left',
);
// Next to a narrow thing with nothing behind it, the thing is meant.
assert.equal(
  tap(({ clientX }) => (clientX > 105 ? 'tower' : null)),
  'tower',
);
assert.ok(slopOf({ pointerType: 'touch' }) > slopOf({ pointerType: 'mouse' }));
console.log('Taps with a finger passed.');
