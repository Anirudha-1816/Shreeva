import multer from 'multer';
import { ApiError } from '../../../utils/ApiError.js';

export const MAX_BODY_METRIC_PHOTO_BYTES = 5 * 1024 * 1024;

const PHOTO_SIGNATURES = [
  {
    mimeType: 'image/jpeg',
    matches: (buffer) => buffer.length >= 3
      && buffer[0] === 0xff
      && buffer[1] === 0xd8
      && buffer[2] === 0xff,
  },
  {
    mimeType: 'image/png',
    matches: (buffer) => buffer.length >= 8
      && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mimeType: 'image/webp',
    matches: (buffer) => buffer.length >= 12
      && buffer.toString('ascii', 0, 4) === 'RIFF'
      && buffer.toString('ascii', 8, 12) === 'WEBP',
  },
];

export const detectBodyMetricPhotoMimeType = (buffer) => {
  if (!Buffer.isBuffer(buffer)) {
    throw new ApiError(400, 'Choose a JPEG, PNG, or WebP photo.');
  }

  const signature = PHOTO_SIGNATURES.find(({ matches }) => matches(buffer));
  if (!signature) {
    throw new ApiError(415, 'Photos must be JPEG, PNG, or WebP.');
  }

  return signature.mimeType;
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_BODY_METRIC_PHOTO_BYTES,
    files: 1,
    fields: 0,
    parts: 1,
  },
});

export const uploadBodyMetricPhoto = (req, res, next) => {
  upload.single('photo')(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(413, 'Photo must be 5 MB or smaller.'));
      }

      return next(new ApiError(400, 'Choose one photo to upload.'));
    }

    return next(error);
  });
};
