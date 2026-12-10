import { randomUUID } from 'crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import mongoose from 'mongoose';
import multer from 'multer';
import AppError from '../utils/appError.js';
import ResourceDocument from '../models/resourceDocument.model.js';
import WebsiteBranch from '../models/websiteBranch.model.js';
import UpcomingPrograms from '../models/upcomingPrograms.model.js';
import { getR2Client } from '../services/resourceStorage.js';
import { reserveR2Operation, r2StorageBudget } from '../services/r2Usage.js';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedImageTypes.has(file.mimetype)) {
      callback(new AppError('Upload a JPEG, PNG, or WebP image.', 400));
      return;
    }
    callback(null, true);
  },
});

export const parseWebsiteBranchImage = (req, res, next) => {
  imageUpload.single('image')(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      next(new AppError('Branch images must be 8 MB or smaller.', 413));
      return;
    }
    next(error);
  });
};

const cleanPayload = (body = {}) => ({
  title: typeof body.title === 'string' ? body.title.trim() : '',
  location: typeof body.location === 'string' ? body.location.trim() : '',
  stateLabel: typeof body.stateLabel === 'string' ? body.stateLabel.trim() : '',
  description: typeof body.description === 'string' ? body.description.trim() : '',
});

const imageExtension = (file) => {
  const buffer = file?.buffer;
  if (!buffer) throw new AppError('Choose a branch image to upload.', 400);
  if (file.mimetype === 'image/jpeg' && buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (file.mimetype === 'image/png' && buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (file.mimetype === 'image/webp' && buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  throw new AppError('The selected file does not contain a valid JPEG, PNG, or WebP image.', 400);
};

const getImageStorageUsed = async () => {
  const [documents, websiteImages, programImages] = await Promise.all([
    ResourceDocument.aggregate([{ $group: { _id: null, bytes: { $sum: '$size' } } }]),
    WebsiteBranch.aggregate([{ $group: { _id: null, bytes: { $sum: '$imageSize' } } }]),
    UpcomingPrograms.aggregate([{ $unwind: '$programs' }, { $group: { _id: null, bytes: { $sum: '$programs.imageSize' } } }]),
  ]);
  return (documents[0]?.bytes || 0) + (websiteImages[0]?.bytes || 0) + (programImages[0]?.bytes || 0);
};

const toPublicBranch = (branch) => {
  const data = typeof branch.toObject === 'function' ? branch.toObject() : branch;
  const imageKey = data.imageKey;
  const publicData = { ...data };
  delete publicData.imageKey;
  delete publicData.imageType;
  delete publicData.imageSize;
  return {
    ...publicData,
    imageUrl: imageKey ? `/api/website-branches/${data._id}/image` : data.imageUrl || '',
  };
};

const validatePayload = (payload) => {
  const limits = { title: 80, location: 60, stateLabel: 60, description: 320 };
  for (const [field, limit] of Object.entries(limits)) {
    if (!payload[field] || payload[field].length > limit) {
      throw new AppError(`${field} is required and must be ${limit} characters or fewer.`, 400);
    }
  }
};

async function saveImage(file, existingImageSize = 0) {
  const extension = imageExtension(file);
  const storageUsed = await getImageStorageUsed();
  if (storageUsed - existingImageSize + file.size > r2StorageBudget()) {
    throw new AppError('Upload paused to stay below the configured R2 storage safety limit.', 413);
  }
  await reserveR2Operation('write');
  const key = `website-branches/${randomUUID()}.${extension}`;
  const client = getR2Client();
  await client.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: key,
    Body: file.buffer,
    ContentLength: file.size,
    ContentType: file.mimetype,
    ContentDisposition: 'inline',
  }));
  return { key, size: file.size, type: file.mimetype };
}

async function deleteStoredImage(key) {
  if (!key) return;
  await reserveR2Operation('write');
  await getR2Client().send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: key }));
}

export const listPublicWebsiteBranches = async (_req, res, next) => {
  try {
    const branches = await WebsiteBranch.find().sort({ createdAt: 1, _id: 1 }).lean();
    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      status: 'success',
      results: branches.length,
      data: { branches: branches.map(toPublicBranch) },
    });
  } catch (error) {
    next(error);
  }
};

export const getWebsiteBranchImage = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid website branch ID.', 400));
    const branch = await WebsiteBranch.findById(req.params.id).select('imageKey imageType').lean();
    if (!branch?.imageKey) return next(new AppError('Branch image not found.', 404));
    await reserveR2Operation('read');
    const result = await getR2Client().send(new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: branch.imageKey,
    }));
    res.set({
      'Content-Type': branch.imageType,
      'Content-Length': result.ContentLength,
      'Content-Disposition': 'inline',
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    result.Body.pipe(res);
  } catch (error) {
    next(error);
  }
};

export const createWebsiteBranch = async (req, res, next) => {
  let uploadedImage;
  try {
    const payload = cleanPayload(req.body);
    validatePayload(payload);
    uploadedImage = await saveImage(req.file);
    const branch = await WebsiteBranch.create({
      ...payload,
      imageKey: uploadedImage.key,
      imageType: uploadedImage.type,
      imageSize: uploadedImage.size,
    });
    res.status(201).json({ status: 'success', data: { branch: toPublicBranch(branch) } });
  } catch (error) {
    if (uploadedImage?.key) {
      try { await deleteStoredImage(uploadedImage.key); } catch { /* Preserve the original failure. */ }
    }
    next(error);
  }
};

export const updateWebsiteBranch = async (req, res, next) => {
  let uploadedImage;
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid website branch ID.', 400));
    const branch = await WebsiteBranch.findById(req.params.id);
    if (!branch) return next(new AppError('Website branch not found.', 404));
    const previousImageKey = branch.imageKey;
    const payload = cleanPayload(req.body);
    validatePayload(payload);
    if (req.file) uploadedImage = await saveImage(req.file, branch.imageSize || 0);
    Object.assign(branch, payload);
    if (uploadedImage) {
      branch.imageKey = uploadedImage.key;
      branch.imageType = uploadedImage.type;
      branch.imageSize = uploadedImage.size;
      branch.imageUrl = '';
    }
    await branch.save();
    if (uploadedImage && previousImageKey) {
      try { await deleteStoredImage(previousImageKey); } catch { /* Keep the saved replacement available. */ }
    }
    res.status(200).json({ status: 'success', data: { branch: toPublicBranch(branch) } });
  } catch (error) {
    if (uploadedImage?.key) {
      try { await deleteStoredImage(uploadedImage.key); } catch { /* Preserve the original failure. */ }
    }
    next(error);
  }
};

export const deleteWebsiteBranch = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid website branch ID.', 400));
    const branch = await WebsiteBranch.findById(req.params.id);
    if (!branch) return next(new AppError('Website branch not found.', 404));
    await deleteStoredImage(branch.imageKey);
    await branch.deleteOne();
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};
