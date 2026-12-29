import test from 'node:test';
import assert from 'node:assert/strict';
import { loginSchema, signupSchema } from '../src/modules/auth/validations/auth.validator.js';

const signupPayload = (dob) => ({
  fullName: 'Test User',
  email: 'test@example.com',
  password: 'Securepass123',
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

test('signup validates name, email, password, and city', () => {
  const validDob = '2000-01-01';

  assert.equal(signupSchema.safeParse({
    ...signupPayload(validDob),
    fullName: '  Ab  ',
  }).success, false);

  assert.equal(signupSchema.safeParse({
    ...signupPayload(validDob),
    fullName: '12345',
  }).success, false);

  assert.equal(signupSchema.safeParse({
    ...signupPayload(validDob),
    email: '  test@example.com  ',
  }).success, true);

  assert.equal(signupSchema.safeParse({
    ...signupPayload(validDob),
    password: 'Abc12345',
  }).success, true);

  assert.equal(signupSchema.safeParse({
    ...signupPayload(validDob),
    password: 'Abc123',
  }).success, false);

  assert.equal(signupSchema.safeParse({
    ...signupPayload(validDob),
    password: 'lowercase123',
  }).success, false);

  assert.equal(signupSchema.safeParse({
    ...signupPayload(validDob),
    password: `Abcdefg1${'x'.repeat(57)}`,
  }).success, false);

  assert.equal(signupSchema.safeParse({
    ...signupPayload(validDob),
    city: ' ',
  }).success, false);
});

test('login validation remains compatible with old passwords', () => {
  assert.equal(loginSchema.safeParse({
    email: 'old@example.com',
    password: 'oldpassword',
  }).success, true);
});
