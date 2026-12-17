import test from 'node:test';
import assert from 'node:assert/strict';
import { extractApiPayload, getApiErrorMessage } from '../src/api/response.js';

test('extracts the payload from a successful API envelope', () => {
  const payload = [{ id: 'item-1' }];
  assert.equal(extractApiPayload({ data: { success: true, data: payload } }), payload);
});

test('allows successful responses without a data field', () => {
  assert.equal(extractApiPayload({ data: { success: true, message: 'Account deleted' } }), undefined);
});

test('rejects malformed or unsuccessful API envelopes', () => {
  assert.throws(() => extractApiPayload({ data: { success: false } }), /invalid response/i);
  assert.throws(() => extractApiPayload({ data: null }), /invalid response/i);
});

test('formats rate-limit errors with the Retry-After delay', () => {
  const error = {
    response: {
      status: 429,
      data: { message: 'Too many requests' },
      headers: { 'retry-after': '60' },
    },
  };

  assert.equal(getApiErrorMessage(error, 'Request failed'), 'Too many requests Retry in about 1 minute.');
});
