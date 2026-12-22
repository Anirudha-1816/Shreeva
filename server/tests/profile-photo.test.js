import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { User } from '../src/modules/auth/models/user.model.js';
import { auth } from '../src/middleware/auth.middleware.js';
import authRoutes from '../src/modules/auth/routes/auth.routes.js';
import {
  detectProfilePhotoMimeType,
  MAX_PROFILE_PHOTO_BYTES,
  uploadProfilePhoto,
} from '../src/modules/auth/middleware/profilePhotoUpload.js';

test('profile photo MIME type is detected from JPEG, PNG, and WebP signatures', () => {
  assert.equal(detectProfilePhotoMimeType(Buffer.from([0xff, 0xd8, 0xff, 0x00])), 'image/jpeg');
  assert.equal(
    detectProfilePhotoMimeType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'image/png'
  );
  assert.equal(detectProfilePhotoMimeType(Buffer.from('RIFF0000WEBP')), 'image/webp');
  assert.throws(
    () => detectProfilePhotoMimeType(Buffer.from('not an image')),
    (error) => error.statusCode === 415
  );
});

test('profile photo upload is size-limited and auth routes use protected photo endpoints', async () => {
  const app = express();
  app.post('/photo', uploadProfilePhoto, (req, res) => res.sendStatus(204));
  app.use((error, req, res, next) => {
    res.status(error.statusCode || 500).json({ message: error.message });
  });
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });

  try {
    const form = new FormData();
    form.append(
      'photo',
      new Blob([Buffer.alloc(MAX_PROFILE_PHOTO_BYTES + 1)], { type: 'image/jpeg' }),
      'profile.jpg'
    );
    const response = await fetch(`http://127.0.0.1:${server.address().port}/photo`, {
      method: 'POST',
      body: form,
    });

    assert.equal(response.status, 413);
    assert.match((await response.json()).message, /5 MB or smaller/);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  const uploadRoute = authRoutes.stack.find(
    (layer) => layer.route?.path === '/me/profile-photo' && layer.route.methods.put
  );
  const readRoute = authRoutes.stack.find(
    (layer) => layer.route?.path === '/me/profile-photo' && layer.route.methods.get
  );
  assert.ok(uploadRoute);
  assert.ok(readRoute);
  assert.equal(uploadRoute.route.stack[1].handle, auth);
  assert.equal(readRoute.route.stack[1].handle, auth);
  assert.equal(User.schema.path('profilePhoto.publicId').options.select, false);
});
