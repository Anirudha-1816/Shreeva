import { randomBytes } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { ApiError } from '../../../utils/ApiError.js';
import { User } from '../models/user.model.js';
import { MAX_PROFILE_PHOTO_BYTES, detectProfilePhotoMimeType } from '../middleware/profilePhotoUpload.js';

const PROFILE_PHOTO_FOLDER = 'profile-photos';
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
    throw new ApiError(503, 'Profile photo storage is not configured.');
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
  return cloudinary;
};

const uploadToCloudinary = (client, buffer, publicId) => new Promise((resolve, reject) => {
  const stream = client.uploader.upload_stream(
    {
      folder: PROFILE_PHOTO_FOLDER,
      public_id: publicId,
      resource_type: 'image',
      type: 'authenticated',
      overwrite: false,
      unique_filename: false,
      use_filename: false,
    },
    (error, result) => {
      if (error) return reject(error);
      if (!result?.public_id) return reject(new Error('Cloudinary returned incomplete profile photo metadata.'));
      return resolve(result);
    }
  );
  stream.on('error', reject);
  stream.end(buffer);
});

const deleteFromCloudinary = async (publicId) => {
  const result = await getCloudinary().uploader.destroy(publicId, {
    resource_type: 'image',
    type: 'authenticated',
    invalidate: true,
  });
  if (result.result !== 'ok' && result.result !== 'not found') {
    throw new Error('Cloudinary did not confirm profile photo deletion.');
  }
};

const cleanupUploadedAsset = async (publicId) => {
  try {
    await deleteFromCloudinary(publicId);
  } catch (error) {
    console.error('Could not clean up an unreferenced profile photo:', error.message);
  }
};

export const saveProfilePhoto = async (userId, file) => {
  if (!file?.buffer || file.buffer.length === 0) {
    throw new ApiError(400, 'Choose a profile photo to upload.');
  }
  if (file.buffer.length > MAX_PROFILE_PHOTO_BYTES) {
    throw new ApiError(413, 'Profile photo must be 5 MB or smaller.');
  }

  const mimeType = detectProfilePhotoMimeType(file.buffer);
  const user = await User.findById(userId).select('+profilePhoto.publicId');
  if (!user) throw new ApiError(404, 'User not found.');

  const previousPhoto = user.profilePhoto?.toObject();
  const generatedPublicId = randomBytes(32).toString('hex');
  const client = getCloudinary();
  let uploadedAsset;
  try {
    uploadedAsset = await uploadToCloudinary(client, file.buffer, generatedPublicId);
  } catch (error) {
    console.error('Cloudinary profile photo upload failed:', error.message);
    throw new ApiError(502, 'Could not upload your profile photo.');
  }

  const photo = {
    publicId: uploadedAsset.public_id,
    mimeType,
    size: file.buffer.length,
    uploadedAt: new Date(),
  };
  const photoFilter = previousPhoto
    ? { 'profilePhoto.publicId': previousPhoto.publicId }
    : { 'profilePhoto.publicId': { $exists: false } };
  let updatedUser;
  try {
    updatedUser = await User.findOneAndUpdate(
      { _id: userId, ...photoFilter },
      { $set: { profilePhoto: photo } },
      { returnDocument: 'after', runValidators: true }
    );
  } catch (error) {
    await cleanupUploadedAsset(uploadedAsset.public_id);
    throw error;
  }

  if (!updatedUser) {
    await cleanupUploadedAsset(uploadedAsset.public_id);
    throw new ApiError(409, 'Your profile photo changed. Please try again.');
  }

  if (previousPhoto) {
    try {
      await deleteFromCloudinary(previousPhoto.publicId);
    } catch (error) {
      console.error('Cloudinary previous profile photo cleanup failed:', error.message);
      const rollback = await User.updateOne(
        { _id: userId, 'profilePhoto.publicId': photo.publicId },
        { $set: { profilePhoto: previousPhoto } }
      );
      if (rollback.modifiedCount) {
        await cleanupUploadedAsset(photo.publicId);
        throw new ApiError(502, 'Could not replace the profile photo. The previous photo was kept.');
      }
      throw new ApiError(502, 'The new profile photo was saved, but the previous photo could not be removed.');
    }
  }

  return {
    mimeType: photo.mimeType,
    size: photo.size,
    uploadedAt: photo.uploadedAt,
  };
};

export const getProfilePhoto = async (userId) => {
  const user = await User.findById(userId).select('+profilePhoto.publicId');
  if (!user?.profilePhoto?.publicId) throw new ApiError(404, 'Profile photo not found.');

  const photo = user.profilePhoto;
  const downloadUrl = getCloudinary().utils.private_download_url(
    photo.publicId,
    PHOTO_FORMATS[photo.mimeType],
    {
      resource_type: 'image',
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + 60,
    }
  );

  let response;
  try {
    response = await fetch(downloadUrl, { signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new ApiError(502, 'Could not retrieve your profile photo.');
  }
  if (!response.ok) throw new ApiError(502, 'Could not retrieve your profile photo.');
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_PROFILE_PHOTO_BYTES) {
    throw new ApiError(502, 'The stored profile photo has an invalid size.');
  }

  let buffer;
  try {
    buffer = Buffer.from(await response.arrayBuffer());
  } catch {
    throw new ApiError(502, 'Could not retrieve your profile photo.');
  }
  if (buffer.length === 0 || buffer.length > MAX_PROFILE_PHOTO_BYTES) {
    throw new ApiError(502, 'The stored profile photo has an invalid size.');
  }
  let detectedMimeType;
  try {
    detectedMimeType = detectProfilePhotoMimeType(buffer);
  } catch {
    throw new ApiError(502, 'The stored profile photo has an invalid file type.');
  }
  if (detectedMimeType !== photo.mimeType) {
    throw new ApiError(502, 'The stored profile photo has an invalid file type.');
  }

  return { buffer, mimeType: photo.mimeType };
};
