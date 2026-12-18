import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareBodyMetricPhoto } from './prepareBodyMetricPhoto.js';

const originalDescriptors = {};

const setGlobal = (name, value) => {
  originalDescriptors[name] = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, value });
};

const restoreGlobal = (name) => {
  const descriptor = originalDescriptors[name];
  if (descriptor) Object.defineProperty(globalThis, name, descriptor);
  else delete globalThis[name];
  delete originalDescriptors[name];
};

const withCanvas = async (bitmapSize, blobSize, run) => {
  let canvasSize;
  let requestedQuality;
  let bitmapClosed = false;
  setGlobal('createImageBitmap', async () => ({
    width: bitmapSize.width,
    height: bitmapSize.height,
    close: () => { bitmapClosed = true; },
  }));
  setGlobal('document', {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({
        drawImage: (_source, x, y, width, height) => {
          canvasSize = { width, height };
        },
      }),
      toBlob: (callback, type, quality) => {
        requestedQuality = quality;
        callback(new Blob([new Uint8Array(blobSize)], { type }));
      },
    }),
  });

  try {
    await run(() => ({ canvasSize, requestedQuality, bitmapClosed }));
  } finally {
    restoreGlobal('createImageBitmap');
    restoreGlobal('document');
  }
};

test('photo preparation caps the longest side at 1600px and encodes at 0.8 quality', async () => {
  await withCanvas({ width: 4000, height: 2000 }, 64, async (getResults) => {
    const prepared = await prepareBodyMetricPhoto(
      new File([new Uint8Array([1])], 'original.jpeg', { type: 'image/jpeg' })
    );

    assert.deepEqual(getResults().canvasSize, { width: 1600, height: 800 });
    assert.equal(getResults().requestedQuality, 0.8);
    assert.equal(getResults().bitmapClosed, true);
    assert.equal(prepared.type, 'image/webp');
    assert.equal(prepared.size, 64);
  });
});

test('photo preparation rejects output above 5 MB', async () => {
  await withCanvas({ width: 800, height: 600 }, 5 * 1024 * 1024 + 1, async () => {
    await assert.rejects(
      prepareBodyMetricPhoto(
        new File([new Uint8Array([1])], 'original.png', { type: 'image/png' })
      ),
      /larger than 5 MB/
    );
  });
});

test('unsupported HEIC decoding gets a friendly format message', async () => {
  const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
  const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
  let revoked = false;
  setGlobal('createImageBitmap', async () => {
    throw new Error('Unsupported format');
  });
  setGlobal('Image', class {
    set src(_value) {
      queueMicrotask(() => this.onerror());
    }
  });
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: () => 'blob:heic-photo',
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: () => { revoked = true; },
  });

  try {
    await assert.rejects(
      prepareBodyMetricPhoto(
        new File([new Uint8Array([1])], 'photo.heic', { type: 'image/heic' })
      ),
      /browser could not open that HEIC photo/
    );
    assert.equal(revoked, true);
  } finally {
    restoreGlobal('createImageBitmap');
    restoreGlobal('Image');
    if (originalCreateObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
    } else {
      delete URL.createObjectURL;
    }
    if (originalRevokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectURL);
    } else {
      delete URL.revokeObjectURL;
    }
  }
});
