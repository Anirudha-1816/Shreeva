import { randomBytes } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { ApiError } from '../../../utils/ApiError.js';
import { BodyMetric } from '../models/exercise.model.js';
import {
  detectBodyMetricPhotoMimeType,
  MAX_BODY_METRIC_PHOTO_BYTES,
} from '../middleware/bodyMetricPhotoUpload.js';

const CLOUDINARY_FOLDER = 'body-metric-photos';
const PHOTO_FORMATS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const getCloudinary = () => {
  const cloudName = process.env.CLOUD_NAME;
  const apiKey = process.env.CLOUD_API;
  const apiSecret = process.env.CLOUD_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError(503, 'Private photo storage is not configured.');
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return cloudinary;
};

const safePhotoMetadata = (photo) => ({
  mimeType: photo.mimeType,
  size: photo.size,
  uploadedAt: photo.uploadedAt,
});

const getOwnedMetric = async (userId, metricId) => {
  const metric = await BodyMetric.findOne({ _id: metricId, userId }).select('+photo');
  if (!metric) throw new ApiError(404, 'Body metric not found.');
  return metric;
};

const uploadToCloudinary = (client, buffer, publicId) => new Promise((resolve, reject) => {
  const uploadStream = client.uploader.upload_stream(
    {
      folder: CLOUDINARY_FOLDER,
      public_id: publicId,
      resource_type: 'image',
      type: 'authenticated',
      overwrite: false,
      unique_filename: false,
      use_filename: false,
    },
    (error, result) => {
      if (error) return reject(error);
      if (!result?.secure_url || !result.public_id) {
        return reject(new Error('Cloudinary returned incomplete photo metadata.'));
      }
      return resolve(result);
    }
  );
  uploadStream.on('error', reject);
  uploadStream.end(buffer);
});

const deleteFromCloudinary = async (publicId) => {
  const result = await getCloudinary().uploader.destroy(publicId, {
    resource_type: 'image',
    type: 'authenticated',
    invalidate: true,
  });

  if (result.result !== 'ok' && result.result !== 'not found') {
    throw new Error('Cloudinary did not confirm photo deletion.');
  }
};

const cleanupUploadedAsset = async (publicId) => {
  try {
    await deleteFromCloudinary(publicId);
  } catch (error) {
    console.error('Could not clean up an unreferenced body-metric photo:', error.message);
  }
};

const assertPhotoBuffer = (file, mimeType) => {
  if (!file?.buffer || !Buffer.isBuffer(file.buffer)) {
    throw new ApiError(400, 'Choose a photo to upload.');
  }
  if (file.buffer.length === 0 || file.buffer.length > MAX_BODY_METRIC_PHOTO_BYTES) {
    throw new ApiError(413, 'Photo must be larger than 0 bytes and 5 MB or smaller.');
  }
  if (!PHOTO_FORMATS[mimeType]) {
    throw new ApiError(415, 'Photos must be JPEG, PNG, or WebP.');
  }
};

export const listBodyMetricPhotos = async (userId) => {
  const metrics = await BodyMetric.find({
    userId,
    'photo.publicId': { $exists: true },
  })
    .select('_id date weight chest waist hips arms legs photo')
    .select('+photo')
    .sort({ date: -1, _id: -1 })
    .lean();

  return metrics.map((metric) => ({
    metricId: metric._id,
    date: metric.date,
    weight: metric.weight,
    chest: metric.chest,
    waist: metric.waist,
    hips: metric.hips,
    arms: metric.arms,
    legs: metric.legs,
    photo: safePhotoMetadata(metric.photo),
  }));
};

export const saveBodyMetricPhoto = async (userId, metricId, file, mimeType) => {
  assertPhotoBuffer(file, mimeType);
  const metric = await getOwnedMetric(userId, metricId);
  const previousPhoto = metric.photo?.toObject();
  const generatedPublicId = randomBytes(32).toString('hex');
  const client = getCloudinary();
  let uploadedAsset;

  try {
    uploadedAsset = await uploadToCloudinary(client, file.buffer, generatedPublicId);
  } catch (error) {
    console.error('Cloudinary body-metric photo upload failed:', error.message);
    throw new ApiError(502, 'Could not upload the photo. Your body metric is unchanged.');
  }

  const photo = {
    url: uploadedAsset.secure_url,
    publicId: uploadedAsset.public_id,
    mimeType,
    size: file.buffer.length,
    uploadedAt: new Date(),
  };
  const photoFilter = previousPhoto
    ? { 'photo.publicId': previousPhoto.publicId }
    : { photo: { $exists: false } };
  const updatedMetric = await BodyMetric.findOneAndUpdate(
    { _id: metricId, userId, ...photoFilter },
    { $set: { photo } },
    { returnDocument: 'after', runValidators: true }
  ).select('+photo');

  if (!updatedMetric) {
    await cleanupUploadedAsset(uploadedAsset.public_id);
    const stillOwned = await BodyMetric.exists({ _id: metricId, userId });
    if (!stillOwned) throw new ApiError(404, 'Body metric not found.');
    throw new ApiError(409, 'This photo changed. Refresh the entry and try again.');
  }

  if (previousPhoto) {
    try {
      await deleteFromCloudinary(previousPhoto.publicId);
    } catch (error) {
      console.error('Cloudinary body-metric photo replacement cleanup failed:', error.message);
      const rollback = await BodyMetric.updateOne(
        { _id: metricId, userId, 'photo.publicId': photo.publicId },
        { $set: { photo: previousPhoto } }
      );
      if (rollback.modifiedCount) {
        await cleanupUploadedAsset(photo.publicId);
        throw new ApiError(502, 'Could not replace the photo. The previous photo was kept.');
      }

      throw new ApiError(502, 'The replacement photo is saved, but the previous photo could not be removed.');
    }
  }

  return {
    metricId: updatedMetric._id,
    photo: safePhotoMetadata(photo),
  };
};

export const getBodyMetricPhoto = async (userId, metricId) => {
  const metric = await getOwnedMetric(userId, metricId);
  if (!metric.photo?.publicId) throw new ApiError(404, 'Photo not found.');

  const photo = metric.photo.toObject();
  const expiresAt = Math.floor(Date.now() / 1000) + 60;
  const downloadUrl = getCloudinary().utils.private_download_url(
    photo.publicId,
    PHOTO_FORMATS[photo.mimeType],
    {
      resource_type: 'image',
      type: 'authenticated',
      expires_at: expiresAt,
    }
  );

  let response;
  try {
    response = await fetch(downloadUrl, { signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new ApiError(502, 'Could not retrieve the photo from private storage.');
  }

  if (!response.ok) {
    throw new ApiError(502, 'Could not retrieve the photo from private storage.');
  }
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_METRIC_PHOTO_BYTES) {
    throw new ApiError(502, 'The stored photo has an invalid size.');
  }

  let buffer;
  try {
    buffer = Buffer.from(await response.arrayBuffer());
  } catch {
    throw new ApiError(502, 'Could not retrieve the photo from private storage.');
  }
  if (buffer.length === 0 || buffer.length > MAX_BODY_METRIC_PHOTO_BYTES) {
    throw new ApiError(502, 'The stored photo has an invalid size.');
  }
  try {
    if (detectBodyMetricPhotoMimeType(buffer) !== photo.mimeType) {
      throw new ApiError(502, 'The stored photo has an invalid file type.');
    }
  } catch {
    throw new ApiError(502, 'The stored photo has an invalid file type.');
  }

  return { buffer, mimeType: photo.mimeType };
};

export const removeBodyMetricPhoto = async (userId, metricId) => {
  const metric = await getOwnedMetric(userId, metricId);
  if (!metric.photo?.publicId) {
    return { metricId: metric._id, removed: false };
  }

  const photo = metric.photo.toObject();
  await deleteFromCloudinary(photo.publicId);
  await BodyMetric.updateOne(
    { _id: metricId, userId, 'photo.publicId': photo.publicId },
    { $unset: { photo: 1 } }
  );

  return { metricId: metric._id, removed: true };
};

export const deleteBodyMetric = async (userId, metricId) => {
  const metric = await getOwnedMetric(userId, metricId);
  if (metric.photo?.publicId) {
    await deleteFromCloudinary(metric.photo.publicId);
  }

  const result = await BodyMetric.deleteOne({ _id: metricId, userId });
  if (!result.deletedCount) throw new ApiError(404, 'Body metric not found.');
  return { deleted: true };
};

export const deleteBodyMetricPhotosForUser = async (userId) => {
  const metrics = await BodyMetric.find({
    userId,
    'photo.publicId': { $exists: true },
  })
    .select('_id photo')
    .select('+photo');

  let failedDeletions = 0;
  for (const metric of metrics) {
    try {
      await deleteFromCloudinary(metric.photo.publicId);
    } catch (error) {
      console.error('Cloudinary body-metric photo cleanup failed:', error.message);
      failedDeletions += 1;
      continue;
    }

    await BodyMetric.updateOne(
      { _id: metric._id, userId, 'photo.publicId': metric.photo.publicId },
      { $unset: { photo: 1 } }
    );
  }

  if (failedDeletions) {
    throw new ApiError(502, 'Some private photos could not be deleted. Please try again.');
  }
};
