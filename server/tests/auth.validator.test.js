import test from 'node:test';
import assert from 'node:assert/strict';
import { signupSchema } from '../src/modules/auth/validations/auth.validator.js';

const signupPayload = (dob) => ({
  fullName: 'Test User',
  email: 'test@example.com',
  password: 'securepass123',
  dob,
  city: 'Test City',
  termsAccepted: true,
});

test('signup rejects users younger than 13', () => {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - 13);
  date.setUTCDate(date.getUTCDate() + 1);
  const dob = date.toISOString().slice(0, 10);

  assert.equal(signupSchema.safeParse(signupPayload(dob)).success, false);
});

test('signup accepts users who turn 13 today', () => {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - 13);
  const dob = date.toISOString().slice(0, 10);

  assert.equal(signupSchema.safeParse(signupPayload(dob)).success, true);
});

test('signup rejects invalid calendar dates', () => {
  assert.equal(signupSchema.safeParse(signupPayload('2025-02-30')).success, false);
});
