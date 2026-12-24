import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../../app.js';
import { getIndiaDateKey } from './utils/indiaDate.js';
import { savePushSubscriptionSchema } from './validations/pushReminder.validator.js';

test('push reminder endpoints are mounted and subscription status is protected', async (t) => {
  const server = app.listen(0);
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/push-reminders`;

  const configurationResponse = await fetch(`${baseUrl}/configuration`);
  assert.equal(configurationResponse.status, 200);
  const configuration = await configurationResponse.json();
  assert.equal(configuration.success, true);
  assert.equal(typeof configuration.data.enabled, 'boolean');

  const statusResponse = await fetch(`${baseUrl}/subscription`);
  assert.equal(statusResponse.status, 401);
});

test('India reminder date changes at midnight Asia/Kolkata', () => {
  assert.equal(getIndiaDateKey(new Date('2026-01-01T18:29:59.000Z')), '2026-01-01');
  assert.equal(getIndiaDateKey(new Date('2026-01-01T18:30:00.000Z')), '2026-01-02');
});

test('push subscriptions accept HTTPS endpoints from supported push services', () => {
  const result = savePushSubscriptionSchema.safeParse({
    endpoint: 'https://fcm.googleapis.com/fcm/send/example-token',
    expirationTime: null,
    keys: { p256dh: 'public-key-value-1234', auth: 'auth-key-value-1234' },
  });
  assert.equal(result.success, true);
});

test('push subscriptions reject endpoints that could target arbitrary hosts', () => {
  for (const endpoint of [
    'http://fcm.googleapis.com/fcm/send/example-token',
    'https://127.0.0.1/private',
    'https://attacker.example/push',
  ]) {
    const result = savePushSubscriptionSchema.safeParse({
      endpoint,
      keys: { p256dh: 'public-key-value-1234', auth: 'auth-key-value-1234' },
    });
    assert.equal(result.success, false, `Expected ${endpoint} to be rejected`);
  }
});
