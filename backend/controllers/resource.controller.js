import { randomUUID } from 'crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import multer from 'multer';
import AppError from '../utils/appError.js';
import ResourceDocument from '../models/resourceDocument.model.js';
import ResourceCategory from '../models/resourceCategory.model.js';
import ResourceUsage from '../models/resourceUsage.model.js';
import Hymn from '../models/hymn.model.js';
import { getR2Client, isR2Configured, listResourceCategories } from '../services/resourceStorage.js';
import { broadcastResourceUpdate } from '../services/resourceEvents.js';
import { notifyHymnPublished, notifyResourcePublished } from '../services/notifications.js';

const MAX_RESOURCE_BYTES = 20 * 1024 * 1024;
const createUpload = () => multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESOURCE_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype !== 'application/pdf' || !file.originalname.toLowerCase().endsWith('.pdf')) {
      callback(new AppError('Only PDF files are allowed', 400));
      return;
    }
    callback(null, true);
  },
});

export const parsePdfUpload = (req, res, next) => {
  createUpload().single('file')(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      next(new AppError(`PDF must be no larger than ${Math.floor(MAX_RESOURCE_BYTES / 1024 / 1024)} MB.`, 413));
      return;
    }
    next(error);
  });
};

const monthKey = () => new Date().toISOString().slice(0, 7);
const readBudget = () => Number(process.env.R2_MONTHLY_READ_BUDGET || 9_000_000);
const writeBudget = () => Number(process.env.R2_MONTHLY_WRITE_BUDGET || 900_000);
const storageBudget = () => Number(process.env.R2_STORAGE_BUDGET_BYTES || 8 * 1024 ** 3);
const normalizeHymnLyrics = (lyrics = '') => lyrics.replace(/\r\n?/g, '\n').trim();
const hymnsMatch = (leftLyrics, leftNumber, rightLyrics, rightNumber) => (
  normalizeHymnLyrics(leftLyrics) === normalizeHymnLyrics(rightLyrics)
  && leftNumber === rightNumber
);
const categorySlug = (value) => value
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 60);

async function reserveOperation(type) {
  const month = monthKey();
  const field = type === 'read' ? 'reads' : 'writes';
  const budget = type === 'read' ? readBudget() : writeBudget();
  let usage;
  try {
    usage = await ResourceUsage.findOneAndUpdate(
      { month, [field]: { $lt: budget } },
      { $inc: { [field]: 1 }, $setOnInsert: { month } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError('Resource storage is paused to stay below its monthly R2 request safety limit.', 429);
    }
    throw error;
  }
  if (!usage || usage[field] > budget) {
    throw new AppError('Resource storage is paused to stay below its monthly R2 request safety limit.', 429);
  }
  return usage;
}

function ensurePdfSignature(file) {
  if (!file || file.buffer.length < 5 || file.buffer.subarray(0, 5).toString() !== '%PDF-') {
    throw new AppError('The selected file is not a valid PDF.', 400);
  }
}

export const listAdminDocuments = async (_req, res, next) => {
  try {
    const [documents, usedBytes, usage, categories] = await Promise.all([
      ResourceDocument.find().sort({ createdAt: -1 }).lean(),
      ResourceDocument.aggregate([{ $group: { _id: null, bytes: { $sum: '$size' } } }]),
      ResourceUsage.findOne({ month: monthKey() }).lean(),
      listResourceCategories({ includeDisabled: true }),
    ]);
    res.status(200).json({
      status: 'success',
      data: {
        documents,
        categories,
        usage: {
          r2Configured: isR2Configured(),
          storageBytes: usedBytes[0]?.bytes || 0,
          storageBudgetBytes: storageBudget(),
          reads: usage?.reads || 0,
          writes: usage?.writes || 0,
          monthlyReadBudget: readBudget(),
          monthlyWriteBudget: writeBudget(),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const listManageCategories = async (_req, res, next) => {
  try {
    const categories = await listResourceCategories({ includeDisabled: true });
    res.status(200).json({ status: 'success', data: { categories } });
  } catch (error) {
    next(error);
  }
};

export const createResourceCategory = async (req, res, next) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const section = typeof req.body.section === 'string' && req.body.section.trim()
      ? req.body.section.trim()
      : title;
    const day = typeof req.body.day === 'string' ? req.body.day.trim() : '';
    if (title.length < 2 || title.length > 80) {
      return next(new AppError('Category name must be between 2 and 80 characters.', 400));
    }
    if (description.length > 240 || section.length > 60 || day.length > 40) {
      return next(new AppError('Category details are too long.', 400));
    }
    const id = categorySlug(title);
    if (!id) return next(new AppError('Enter a valid category name.', 400));
    if (id === 'sunday-hymn' || ['all materials', 'hymn'].includes(section.toLowerCase())) {
      return next(new AppError('Sunday Hymn and the public filter names are reserved.', 400));
    }
    if (await ResourceCategory.exists({ id })) {
      return next(new AppError('A resource category with this name already exists.', 409));
    }
    const category = await ResourceCategory.create({ id, title, description, section, day, enabled: true });
    broadcastResourceUpdate();
    res.status(201).json({ status: 'success', data: { category } });
  } catch (error) {
    next(error);
  }
};

export const updateResourceCategory = async (req, res, next) => {
  try {
    const updates = {};
    if (Object.hasOwn(req.body, 'enabled')) {
      if (typeof req.body.enabled !== 'boolean') {
        return next(new AppError('Choose whether the category is enabled.', 400));
      }
      updates.enabled = req.body.enabled;
    }
    if (Object.hasOwn(req.body, 'title')) {
      if (typeof req.body.title !== 'string' || req.body.title.trim().length < 2 || req.body.title.trim().length > 80) {
        return next(new AppError('Category name must be between 2 and 80 characters.', 400));
      }
      updates.title = req.body.title.trim();
    }
    if (Object.hasOwn(req.body, 'description')) {
      if (typeof req.body.description !== 'string' || req.body.description.trim().length > 240) {
        return next(new AppError('Category description must be 240 characters or fewer.', 400));
      }
      updates.description = req.body.description.trim();
    }
    if (Object.hasOwn(req.body, 'section')) {
      if (typeof req.body.section !== 'string' || req.body.section.trim().length < 1 || req.body.section.trim().length > 60) {
        return next(new AppError('Public section must be between 1 and 60 characters.', 400));
      }
      if (['all materials', 'hymn'].includes(req.body.section.trim().toLowerCase())) {
        return next(new AppError('Sunday Hymn and the public filter names are reserved.', 400));
      }
      updates.section = req.body.section.trim();
    }
    if (Object.hasOwn(req.body, 'day')) {
      if (typeof req.body.day !== 'string' || req.body.day.trim().length > 40) {
        return next(new AppError('Service day must be 40 characters or fewer.', 400));
      }
      updates.day = req.body.day.trim();
    }
    if (!Object.keys(updates).length) {
      return next(new AppError('Provide category details to update.', 400));
    }
    const category = await ResourceCategory.findOneAndUpdate(
      { id: req.params.id },
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    );
    if (!category) return next(new AppError('Resource category not found.', 404));
    broadcastResourceUpdate();
    res.status(200).json({ status: 'success', data: { category } });
  } catch (error) {
    next(error);
  }
};

export const deleteResourceCategory = async (req, res, next) => {
  try {
    const category = await ResourceCategory.findOne({ id: req.params.id });
    if (!category) return next(new AppError('Resource category not found.', 404));
    const documents = await ResourceDocument.find({ category: category.id });
    const client = documents.length ? getR2Client() : null;
    for (const document of documents) {
      await reserveOperation('write');
      await client.send(new DeleteObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: document.objectKey,
      }));
    }
    await ResourceDocument.deleteMany({ category: category.id });
    await category.deleteOne();
    broadcastResourceUpdate();
    res.status(200).json({ status: 'success', data: { deletedDocuments: documents.length } });
  } catch (error) {
    next(error);
  }
};

export const getResourceUsage = async (_req, res, next) => {
  try {
    const [storage, usage] = await Promise.all([
      ResourceDocument.aggregate([{ $group: { _id: null, bytes: { $sum: '$size' } } }]),
      ResourceUsage.findOne({ month: monthKey() }).lean(),
    ]);
    res.status(200).json({
      status: 'success',
      data: {
        usage: {
          r2Configured: isR2Configured(),
          storageBytes: storage[0]?.bytes || 0,
          storageBudgetBytes: storageBudget(),
          reads: usage?.reads || 0,
          writes: usage?.writes || 0,
          monthlyReadBudget: readBudget(),
          monthlyWriteBudget: writeBudget(),
          month: monthKey(),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicHymn = async (_req, res, next) => {
  try {
    const hymn = await Hymn.findOne({ key: 'sunday-hymn' }).select('publishedLyrics publishedNumber publishedAt').lean();
    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      status: 'success',
      data: {
        hymn: {
          lyrics: hymn?.publishedLyrics || '',
          number: hymn?.publishedNumber || null,
          publishedAt: hymn?.publishedAt || null,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getManageHymn = async (_req, res, next) => {
  try {
    const hymn = await Hymn.findOne({ key: 'sunday-hymn' }).lean();
    res.status(200).json({
      status: 'success',
      data: {
        hymn: {
          publishedLyrics: hymn?.publishedLyrics || '',
          publishedNumber: hymn?.publishedNumber || null,
          publishedAt: hymn?.publishedAt || null,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const saveHymn = async (req, res, next) => {
  try {
    const lyrics = typeof req.body.lyrics === 'string' ? req.body.lyrics.trim() : '';
    const hymnNumber = Number(req.body.hymnNumber);
    const publish = req.body.publish === true;
    if (!lyrics) return next(new AppError('Enter hymn lyrics before saving.', 400));
    if (!Number.isInteger(hymnNumber) || hymnNumber < 1 || hymnNumber > 99999) {
      return next(new AppError('Enter a valid hymn number between 1 and 99,999.', 400));
    }
    if (lyrics.length > 8000) return next(new AppError('Hymn lyrics must be 8,000 characters or fewer.', 413));

    if (publish) {
      const current = await Hymn.findOne({ key: 'sunday-hymn' }).lean();
      if (hymnsMatch(lyrics, hymnNumber, current?.publishedLyrics, current?.publishedNumber)) {
        return res.status(200).json({
          status: 'success',
          message: 'This hymn is already published and matches the public website.',
          data: { alreadyPublished: true, hymn: {
            publishedLyrics: current.publishedLyrics,
            publishedNumber: current.publishedNumber,
            publishedAt: current.publishedAt,
          } },
        });
      }
    }

    const update = {
      $set: { updatedBy: req.admin._id },
      $setOnInsert: { key: 'sunday-hymn' },
      $unset: { draftLyrics: '', draftNumber: '' },
    };
    if (publish) {
      update.$set.publishedLyrics = lyrics;
      update.$set.publishedNumber = hymnNumber;
      update.$set.publishedAt = new Date();
    } else {
      return res.status(200).json({
        status: 'success',
        message: 'Drafts are saved in this browser. Publish the hymn to update the public website.',
        data: { saved: false },
      });
    }

    const hymn = await Hymn.findOneAndUpdate(
      { key: 'sunday-hymn' },
      update,
      { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();

    if (publish) {
      broadcastResourceUpdate();
      try {
        await notifyHymnPublished({ hymnNumber });
      } catch (notificationError) {
        console.error('Could not create hymn publication notifications:', notificationError);
      }
    }
    res.status(200).json({
      status: 'success',
      message: publish ? 'Hymn published to the public website.' : 'Hymn lyrics saved as a draft.',
      data: {
        hymn: {
          publishedLyrics: hymn.publishedLyrics,
          publishedNumber: hymn.publishedNumber,
          publishedAt: hymn.publishedAt,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const uploadDocument = async (req, res, next) => {
  let objectKey;
  try {
    const { category } = req.body;
    const validCategories = await listResourceCategories();
    const activeCategory = validCategories.find((item) => item.id === category);
    if (!activeCategory) {
      return next(new AppError('Choose a valid resource category.', 400));
    }
    ensurePdfSignature(req.file);

    const aggregate = await ResourceDocument.aggregate([
      { $group: { _id: null, bytes: { $sum: '$size' } } },
    ]);
    const storageUsed = aggregate[0]?.bytes || 0;
    const oldDocument = req.body.replaceId
      ? await ResourceDocument.findOne({ _id: req.body.replaceId, category })
      : null;
    if (req.body.replaceId && !oldDocument) {
      return next(new AppError('The document to replace was not found in this category.', 404));
    }
    if (!req.body.replaceId) {
      const existingDocument = await ResourceDocument.exists({ category });
      if (existingDocument) {
        const uploadedCategories = await ResourceDocument.distinct('category');
        const allCategoriesUploaded = validCategories.every((item) => uploadedCategories.includes(item.id));
        return next(new AppError(
          allCategoriesUploaded
            ? 'Every enabled resource category already has a PDF. Replace an existing document to upload an update.'
            : 'A PDF is already uploaded for this category. Use Replace to update it.',
          409,
        ));
      }
    }
    if (storageUsed - (oldDocument?.size || 0) + req.file.size > storageBudget()) {
      return next(new AppError('Upload paused to stay below the configured R2 storage safety limit.', 413));
    }

    await reserveOperation('write');
    objectKey = `resources/${category}/${randomUUID()}.pdf`;
    const client = getR2Client();
    await client.send(new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: objectKey,
      Body: req.file.buffer,
      ContentLength: req.file.size,
      ContentType: 'application/pdf',
      ContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(req.file.originalname)}`,
    }));

    const document = await ResourceDocument.create({
      category,
      name: req.file.originalname.replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 180),
      objectKey,
      size: req.file.size,
      uploadedBy: req.admin._id,
    });
    try {
      await notifyResourcePublished({ name: document.name, category: activeCategory.title });
    } catch (notificationError) {
      console.error('Could not create resource publication notifications:', notificationError);
    }
    if (oldDocument) {
      try {
        await reserveOperation('write');
        await client.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: oldDocument.objectKey }));
        await ResourceDocument.deleteOne({ _id: oldDocument._id });
      } catch {
        broadcastResourceUpdate();
        res.status(201).json({ status: 'success', message: 'New PDF uploaded. The previous copy could not be removed; delete it from the resource list when available.', data: { document } });
        return;
      }
    }
    broadcastResourceUpdate();
    res.status(201).json({ status: 'success', data: { document } });
  } catch (error) {
    if (objectKey) {
      try {
        await getR2Client().send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: objectKey }));
      } catch { /* Preserve the original upload error. */ }
    }
    next(error);
  }
};

export const deleteDocument = async (req, res, next) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return next(new AppError('Invalid document ID.', 400));
    const document = await ResourceDocument.findById(req.params.id);
    if (!document) return next(new AppError('Document not found.', 404));
    await reserveOperation('write');
    await getR2Client().send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: document.objectKey }));
    await document.deleteOne();
    broadcastResourceUpdate();
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};

export const deleteAllDocuments = async (_req, res, next) => {
  let didDelete = false;
  try {
    const documents = await ResourceDocument.find();
    const client = getR2Client();
    for (const document of documents) {
      await reserveOperation('write');
      await client.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: document.objectKey }));
      await document.deleteOne();
      didDelete = true;
    }
    if (didDelete) broadcastResourceUpdate();
    res.status(204).end();
  } catch (error) {
    if (didDelete) broadcastResourceUpdate();
    next(error);
  }
};

export const listPublicDocuments = async (_req, res, next) => {
  try {
    const categories = await listResourceCategories();
    const documents = await ResourceDocument.find({
      category: { $in: categories.map(({ id }) => id) },
    }).sort({ createdAt: -1 }).lean();
    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      status: 'success',
      data: {
        categories,
        documents: documents.map(({ _id, category, name, size, createdAt }) => ({ id: _id, category, name, size, uploadedAt: createdAt })),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const downloadDocument = async (req, res, next) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return next(new AppError('Invalid document ID.', 400));
    const document = await ResourceDocument.findById(req.params.id).lean();
    if (!document) return next(new AppError('Document not found.', 404));
    const categoryEnabled = await ResourceCategory.exists({ id: document.category, enabled: true });
    if (!categoryEnabled) return next(new AppError('This resource category is currently disabled.', 404));
    await reserveOperation('read');
    const range = req.headers.range;
    const result = await getR2Client().send(new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: document.objectKey,
      ...(range && { Range: range }),
    }));
    const contentRange = result.ContentRange;
    res.status(contentRange ? 206 : 200).set({
      'Content-Type': 'application/pdf',
      'Content-Length': String(result.ContentLength || document.size),
      'Content-Disposition': `${req.query.download === '1' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(document.name)}`,
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes',
      ...(contentRange && { 'Content-Range': contentRange }),
    });
    result.Body.pipe(res);
  } catch (error) {
    next(error);
  }
};
