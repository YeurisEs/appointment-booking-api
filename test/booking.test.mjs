import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openBookings } from '../booking.mjs';
import { bookingServer } from '../server.mjs';

test('HTTP validation, concurrent conflict, retry and persisted allocation', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-booking-'));
  const path = join(dir, 'bookings.sqlite');
  let store = openBookings(path, () => 0);
  const server = bookingServer(store);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const url = 'http://127.0.0.1:' + server.address().port + '/bookings';
  const post = (requestId, start) => fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestId, start }),
  });
  assert.equal((await fetch(url, { method: 'PUT' })).status, 405);
  assert.equal((await fetch(url, { method: 'POST', body: '{}' })).status, 415);
  for (const [body, status] of [['{', 400], ['x'.repeat(4097), 413]]) {
    assert.equal((await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    })).status, status);
  }
  const time = '2030-01-02T14:00:00Z';
  assert.equal((await post('invalid', '2030-02-30T14:00:00Z')).status, 400);
  const keys = ['one', 'two'];
  const pair = await Promise.all(keys.map(key => post(key, time)));
  assert.deepEqual(pair.map(response => response.status).sort(), [201, 409]);
  const winner = pair.findIndex(response => response.status === 201);
  const first = await pair[winner].json();
  const replay = await post(keys[winner], time);
  assert.equal(replay.status, 200);
  assert.deepEqual(await replay.json(), first);
  assert.equal((await post(keys[winner], '2030-01-02T15:00:00Z')).status, 409);
  assert.equal((await post('partial', '2030-01-02T13:50:00Z')).status, 409);
  assert.equal((await post('buffer', '2030-01-02T14:24:00Z')).status, 409);
  const second = await post('next', '2030-01-02T14:25:00Z');
  assert.equal(second.status, 201);
  assert.equal(first.host, 'host-a');
  assert.equal((await second.json()).host, 'host-b');
  assert.equal((await (await fetch(url)).json()).length, 2);
  const retryTime = '2030-01-02T15:00:00Z';
  const parallelReplays = await Promise.all([post('parallel', retryTime), post('parallel', retryTime)]);
  assert.deepEqual(parallelReplays.map(response => response.status).sort(), [200, 201]);
  const receipts = await Promise.all(parallelReplays.map(response => response.json()));
  assert.deepEqual(receipts[0], receipts[1]);
  store.close();
  store = openBookings(path, () => Date.parse('2031-01-01'));
  assert.deepEqual(store.book({ requestId: keys[winner], start: time }), { booking: first, replayed: true });
  assert.equal(store.list().length, 3);
});
