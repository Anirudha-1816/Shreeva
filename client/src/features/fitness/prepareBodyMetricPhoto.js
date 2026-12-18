const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const SUPPORTED_INPUT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SUPPORTED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const HEIC_EXTENSIONS = new Set(['.heic', '.heif']);
const OUTPUT_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const getExtension = (name = '') => name.slice(name.lastIndexOf('.')).toLowerCase();

const isHeicFile = (file) => (
  file.type.toLowerCase().includes('heic')
  || file.type.toLowerCase().includes('heif')
  || HEIC_EXTENSIONS.has(getExtension(file.name))
);

const decodeImageFile = async (file) => {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      // Fall back to the browser's image decoder below.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = objectUrl;
    });
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      close: () => URL.revokeObjectURL(objectUrl),
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    throw new Error(
      isHeicFile(file)
        ? 'This browser could not open that HEIC photo. Please choose JPEG, PNG, or WebP instead.'
        : 'This photo could not be opened. Please choose another JPEG, PNG, or WebP image.'
    );
  }
};

export const prepareBodyMetricPhoto = async (file) => {
  const mimeType = file.type.toLowerCase();
  const extension = getExtension(file.name);
  if (
    !isHeicFile(file)
    && !SUPPORTED_INPUT_TYPES.has(mimeType)
    && !SUPPORTED_EXTENSIONS.has(extension)
  ) {
    throw new Error('Choose a JPEG, PNG, or WebP photo.');
  }

  const decoded = await decodeImageFile(file);
  try {
    if (!decoded.width || !decoded.height) {
      throw new Error('This photo could not be opened. Please choose another image.');
    }

    const scale = Math.min(1, 1600 / Math.max(decoded.width, decoded.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(decoded.width * scale));
    canvas.height = Math.max(1, Math.round(decoded.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This photo could not be prepared. Please try another image.');
    context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve) => {
      canvas.toBlob(resolve, 'image/webp', 0.8);
    });
    if (!blob) throw new Error('This photo could not be prepared. Please try another image.');
    if (blob.size > MAX_PHOTO_BYTES) {
      throw new Error('This photo is still larger than 5 MB after resizing. Choose a smaller image.');
    }

    const outputType = blob.type.toLowerCase() || 'image/png';
    const outputExtension = OUTPUT_EXTENSIONS[outputType];
    if (!outputExtension) {
      throw new Error('This browser could not prepare the photo. Please use JPEG, PNG, or WebP.');
    }

    return new File([blob], `body-metric-photo.${outputExtension}`, {
      type: outputType,
      lastModified: Date.now(),
    });
  } finally {
    decoded.close();
  }
};
