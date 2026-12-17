import test from 'node:test';
import assert from 'node:assert/strict';
import { withoutUserId } from '../src/utils/withoutUserId.js';

test('client-supplied userId is excluded from updates', () => {
  const data = { userId: 'another-user', title: 'Updated task', status: 'done' };

  assert.deepEqual(withoutUserId(data), {
    title: 'Updated task',
    status: 'done',
  });
  assert.equal(data.userId, 'another-user');
});
