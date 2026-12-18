import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import { BodyMetric } from '../src/modules/fitness/models/exercise.model.js';
import {
  detectBodyMetricPhotoMimeType,
  MAX_BODY_METRIC_PHOTO_BYTES,
  uploadBodyMetricPhoto,
} from '../src/modules/fitness/middleware/bodyMetricPhotoUpload.js';
import {
  deleteBodyMetric,
  getBodyMetricPhoto,
  listBodyMetricPhotos,
  removeBodyMetricPhoto,
  saveBodyMetricPhoto,
} from '../src/modules/fitness/services/bodyMetricPhotoService.js';
import fitnessRoutes from '../src/modules/fitness/routes/fitness.routes.js';

test('fitness routes load with the private photo upload middleware wired', () => {
  assert.equal(typeof fitnessRoutes, 'function');
  const photoUploadRoute = fitnessRoutes.stack.find(
    (layer) => layer.route?.path === '/metrics/:id/photo' && layer.route.methods.post
  );
  assert.equal(photoUploadRoute?.route.stack.length, 3);
});

test('body-metric photo MIME type is detected from JPEG, PNG, and WebP signatures', () => {
  assert.equal(detectBodyMetricPhotoMimeType(Buffer.from([0xff, 0xd8, 0xff, 0x00])), 'image/jpeg');
  assert.equal(
    detectBodyMetricPhotoMimeType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'image/png'
  );
  assert.equal(
    detectBodyMetricPhotoMimeType(Buffer.from('RIFF0000WEBP')),
    'image/webp'
  );
  assert.throws(
    () => detectBodyMetricPhotoMimeType(Buffer.from('not an image')),
    (error) => error.statusCode === 415
  );
});

test('photo upload middleware rejects files above the server size limit', async () => {
  const app = express();
  app.post('/photo', uploadBodyMetricPhoto, (req, res) => res.sendStatus(204));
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
      new Blob([Buffer.alloc(MAX_BODY_METRIC_PHOTO_BYTES + 1)], { type: 'image/jpeg' }),
      'photo.jpg'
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
});

test('photo reads, writes, and deletes look up metrics by both ID and owner', async () => {
  const originalFindOne = BodyMetric.findOne;
  const userId = new mongoose.Types.ObjectId();
  const metricId = new mongoose.Types.ObjectId();
  const filters = [];
  BodyMetric.findOne = (filter) => {
    filters.push(filter);
    return { select: async () => null };
  };

  try {
    const operations = [
      () => getBodyMetricPhoto(userId, metricId),
      () => saveBodyMetricPhoto(
        userId,
        metricId,
        { buffer: Buffer.from([0xff, 0xd8, 0xff]), size: 3 },
        'image/jpeg'
      ),
      () => removeBodyMetricPhoto(userId, metricId),
      () => deleteBodyMetric(userId, metricId),
    ];

    for (const operation of operations) {
      await assert.rejects(operation(), (error) => error.statusCode === 404);
    }

    assert.deepEqual(filters, Array.from({ length: 4 }, () => ({ _id: metricId, userId })));
  } finally {
    BodyMetric.findOne = originalFindOne;
  }
});

test('photo listing is owner-scoped and does not expose storage identifiers or URLs', async () => {
  const originalFind = BodyMetric.find;
  const userId = new mongoose.Types.ObjectId();
  const uploadedAt = new Date('2026-03-01T12:00:00.000Z');
  let filter;
  const query = {
    select: () => query,
    sort: () => query,
    lean: async () => [{
      _id: new mongoose.Types.ObjectId(),
      date: new Date('2026-03-01T00:00:00.000Z'),
      weight: 72,
      photo: {
        mimeType: 'image/jpeg',
        size: 1024,
        uploadedAt,
        url: 'https://private.example/photo',
        publicId: 'private-storage-key',
      },
    }],
  };
  BodyMetric.find = (queryFilter) => {
    filter = queryFilter;
    return query;
  };

  try {
    const photos = await listBodyMetricPhotos(userId);

    assert.deepEqual(filter, { userId, 'photo.publicId': { $exists: true } });
    assert.deepEqual(photos[0].photo, {
      mimeType: 'image/jpeg',
      size: 1024,
      uploadedAt,
    });
    assert.equal(JSON.stringify(photos).includes('private-storage-key'), false);
    assert.equal(JSON.stringify(photos).includes('private.example'), false);
  } finally {
    BodyMetric.find = originalFind;
  }
});
