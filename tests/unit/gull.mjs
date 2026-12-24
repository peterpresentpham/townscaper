import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const JOINTS = 5,
  ZONES = 14;

test('gull.bin holds two whole gulls with joints and colours the game knows', () => {
  const file = readFileSync('src/birds/gull.bin'),
    data = file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
  let at = 0;
  const skip = (bytes) => {
    const from = at;
    at += Math.ceil(bytes / 4) * 4;
    return from;
  };
  const triangles = [0, 1].map(() => {
    const [corners, count] = new Uint32Array(data, skip(8), 2);
    skip(6 * corners);
    const index = new Uint16Array(data, skip(2 * count), count);
    skip(4 * corners);
    const part = new Int8Array(data, skip(4 * corners), 4 * corners);
    assert.ok(index.every((v) => v < corners));
    for (let v = 0; v < corners; v++) {
      assert.ok(part[4 * v] >= 0 && part[4 * v] < JOINTS);
      assert.ok(part[4 * v + 2] >= 0 && part[4 * v + 2] < ZONES);
    }
    return count / 3;
  });
  assert.equal(at, file.length);
  // Close by first, then far away.
  assert.ok(triangles[0] > 5 * triangles[1]);
});
