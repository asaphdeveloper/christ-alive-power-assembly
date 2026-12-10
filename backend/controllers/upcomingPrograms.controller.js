import { randomUUID } from 'crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import mongoose from 'mongoose';
import multer from 'multer';
import Branch from '../models/branch.model.js';
import ResourceDocument from '../models/resourceDocument.model.js';
import WebsiteBranch from '../models/websiteBranch.model.js';
import UpcomingPrograms from '../models/upcomingPrograms.model.js';
import AppError from '../utils/appError.js';
import { getR2Client } from '../services/resourceStorage.js';
import { reserveR2Operation, r2StorageBudget } from '../services/r2Usage.js';

const PROGRAMS_ID = 'public';
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedImageTypes.has(file.mimetype)) return callback(new AppError('Upload a JPEG, PNG, or WebP image.', 400));
    callback(null, true);
  },
});

export const parseProgramImage = (req, res, next) => imageUpload.single('image')(req, res, (error) => {
  if (error?.code === 'LIMIT_FILE_SIZE') return next(new AppError('Program images must be 8 MB or smaller.', 413));
  next(error);
});

function cleanPayload(body = {}) {
  const payload = {
    title: typeof body.title === 'string' ? body.title.trim() : '',
    description: typeof body.description === 'string' ? body.description.trim() : '',
    location: typeof body.location === 'string' ? body.location.trim() : '',
    startsAt: new Date(body.startsAt),
  };
  if (!payload.title || payload.title.length > 100) throw new AppError('Program title is required and must be 100 characters or fewer.', 400);
  if (!payload.description || payload.description.length > 500) throw new AppError('Program description is required and must be 500 characters or fewer.', 400);
  if (!payload.location || payload.location.length > 120) throw new AppError('Program location is required and must be 120 characters or fewer.', 400);
  if (!body.startsAt || !Number.isFinite(payload.startsAt.getTime()) || payload.startsAt <= new Date()) {
    throw new AppError('Choose a valid future program start date and time.', 400);
  }
  return payload;
}

async function getProgramsDocument() {
  await UpcomingPrograms.updateOne(
    { _id: PROGRAMS_ID },
    { $setOnInsert: { programs: [] } },
    { upsert: true },
  );
  return UpcomingPrograms.findById(PROGRAMS_ID);
}

function imageExtension(file) {
  const buffer = file?.buffer;
  if (!buffer) throw new AppError('Choose a program image to upload.', 400);
  if (file.mimetype === 'image/jpeg' && buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (file.mimetype === 'image/png' && buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (file.mimetype === 'image/webp' && buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  throw new AppError('The selected file does not contain a valid JPEG, PNG, or WebP image.', 400);
}

async function getImageStorageUsed() {
  const [documents, branchImages, programImages] = await Promise.all([
    ResourceDocument.aggregate([{ $group: { _id: null, bytes: { $sum: '$size' } } }]),
    WebsiteBranch.aggregate([{ $group: { _id: null, bytes: { $sum: '$imageSize' } } }]),
    UpcomingPrograms.aggregate([{ $unwind: '$programs' }, { $group: { _id: null, bytes: { $sum: '$programs.imageSize' } } }]),
  ]);
  return (documents[0]?.bytes || 0) + (branchImages[0]?.bytes || 0) + (programImages[0]?.bytes || 0);
}

async function saveProgramImage(file, existingImageSize = 0) {
  const extension = imageExtension(file);
  const storageUsed = await getImageStorageUsed();
  if (storageUsed - existingImageSize + file.size > r2StorageBudget()) {
    throw new AppError('Upload paused to stay below the configured R2 storage safety limit.', 413);
  }
  await reserveR2Operation('write');
  const key = `upcoming-programs/${randomUUID()}.${extension}`;
  await getR2Client().send(new PutObjectCommand({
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

const toPublicProgram = (program) => {
  const data = typeof program.toObject === 'function' ? program.toObject() : program;
  const publicData = { ...data };
  delete publicData.imageKey;
  delete publicData.imageType;
  delete publicData.imageSize;
  return { ...publicData, imageUrl: data.imageKey ? `/api/upcoming-programs/${data._id}/image` : '' };
};

export const requireProgramManager = async (req, _res, next) => {
  try {
    if (req.admin.role === 'head-of-media') return next();
    if (req.admin.role !== 'branch-media-admin' || !req.admin.branch) {
      return next(new AppError('Only the Head of Media or Headquarters Branch Media Admin can manage programs.', 403));
    }
    const branch = await Branch.findById(req.admin.branch).select('name').lean();
    if (!branch || !/headquarters?/i.test(branch.name)) {
      return next(new AppError('Only the Headquarters Branch Media Admin can manage programs.', 403));
    }
    next();
  } catch (error) {
    next(error);
  }
};

export const listPublicPrograms = async (_req, res, next) => {
  try {
    const document = await UpcomingPrograms.findById(PROGRAMS_ID).lean();
    const now = new Date();
    const programs = (document?.programs ?? [])
      .filter((program) => new Date(program.startsAt) > now)
      .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
      .map(toPublicProgram);
    res.status(200).json({ status: 'success', data: { programs } });
  } catch (error) {
    next(error);
  }
};

export const listManagedPrograms = async (_req, res, next) => {
  try {
    const document = await UpcomingPrograms.findById(PROGRAMS_ID).lean();
    const programs = (document?.programs ?? []).sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)).map(toPublicProgram);
    res.status(200).json({ status: 'success', data: { programs, limit: 3 } });
  } catch (error) {
    next(error);
  }
};

export const createProgram = async (req, res, next) => {
  let uploadedImage;
  try {
    const payload = cleanPayload(req.body);
    uploadedImage = await saveProgramImage(req.file);
    Object.assign(payload, { imageKey: uploadedImage.key, imageType: uploadedImage.type, imageSize: uploadedImage.size });
    await getProgramsDocument();
    const updated = await UpcomingPrograms.findOneAndUpdate(
      { _id: PROGRAMS_ID, $expr: { $lt: [{ $size: '$programs' }, 3] } },
      { $push: { programs: payload } },
      { new: true, runValidators: true },
    );
    if (!updated) return next(new AppError('A maximum of three programs can be posted. Remove one before adding another.', 409));
    const program = updated.programs.at(-1);
    res.status(201).json({ status: 'success', data: { program: toPublicProgram(program) } });
  } catch (error) {
    if (uploadedImage?.key) {
      try { await deleteStoredImage(uploadedImage.key); } catch { /* Preserve the original failure. */ }
    }
    next(error);
  }
};

export const updateProgram = async (req, res, next) => {
  let uploadedImage;
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid program ID.', 400));
    const payload = cleanPayload(req.body);
    const document = await getProgramsDocument();
    const program = document.programs.id(req.params.id);
    if (!program) return next(new AppError('Program not found.', 404));
    const previousImageKey = program.imageKey;
    if (req.file) uploadedImage = await saveProgramImage(req.file, program.imageSize || 0);
    Object.assign(program, payload);
    if (uploadedImage) {
      program.imageKey = uploadedImage.key;
      program.imageType = uploadedImage.type;
      program.imageSize = uploadedImage.size;
    }
    await document.save();
    if (uploadedImage && previousImageKey) {
      try { await deleteStoredImage(previousImageKey); } catch { /* Keep the saved replacement available. */ }
    }
    res.status(200).json({ status: 'success', data: { program: toPublicProgram(program) } });
  } catch (error) {
    if (uploadedImage?.key) {
      try { await deleteStoredImage(uploadedImage.key); } catch { /* Preserve the original failure. */ }
    }
    next(error);
  }
};

export const deleteProgram = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid program ID.', 400));
    const document = await getProgramsDocument();
    const program = document.programs.id(req.params.id);
    if (!program) return next(new AppError('Program not found.', 404));
    const imageKey = program.imageKey;
    program.deleteOne();
    await document.save();
    await deleteStoredImage(imageKey);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export const getProgramImage = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid program ID.', 400));
    const document = await UpcomingPrograms.findById(PROGRAMS_ID).select('programs._id programs.imageKey programs.imageType').lean();
    const program = document?.programs.find((item) => String(item._id) === req.params.id);
    if (!program?.imageKey) return next(new AppError('Program image not found.', 404));
    await reserveR2Operation('read');
    const result = await getR2Client().send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: program.imageKey }));
    res.set({
      'Content-Type': program.imageType,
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
