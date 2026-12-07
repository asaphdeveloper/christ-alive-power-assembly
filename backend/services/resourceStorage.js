import { S3Client } from '@aws-sdk/client-s3';
import AppError from '../utils/appError.js';
import ResourceCategory from '../models/resourceCategory.model.js';
import ResourceCategoryBootstrap from '../models/resourceCategoryBootstrap.model.js';

let client;
export function isR2Configured() {
  return Boolean(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET_NAME);
}

export function getR2Client() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME } = process.env;
  if (!isR2Configured()) {
    throw new AppError('Cloudflare R2 is not configured. Add the R2 credentials to the backend environment.', 503);
  }
  if (!client) {
    client = new S3Client({
      region: 'auto',
      endpoint: process.env.R2_ENDPOINT || `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    });
  }
  return client;
}

export const DEFAULT_RESOURCE_CATEGORIES = [
  { id: 'sunday-bulletin', title: 'Sunday Bulletin', description: 'Bulletin for the Sunday service.', section: 'Bulletins', day: 'Sunday' },
  { id: 'wednesday-bulletin', title: 'Wednesday Bulletin', description: 'Bulletin for the Wednesday service.', section: 'Bulletins', day: 'Wednesday' },
  { id: 'bible-study-guide', title: 'Bible Study Guide', description: 'Study material for the weekly Bible study.', section: 'Bible study', day: 'Wednesday' },
  { id: 'friday-prayer-meeting', title: 'Friday Prayer Meeting', description: 'Guide for the Friday prayer meeting.', section: 'Prayer', day: 'Friday' },
  { id: 'sunday-school-guide', title: 'Sunday School Guide', description: 'Learning material for Sunday school.', section: 'Sunday school', day: 'Sunday' },
];

export async function listResourceCategories({ includeDisabled = false } = {}) {
  if (!(await ResourceCategoryBootstrap.exists({ key: 'default-categories' }))) {
    await Promise.all(DEFAULT_RESOURCE_CATEGORIES.map((category) =>
      ResourceCategory.updateOne(
        { id: category.id },
        { $setOnInsert: category },
        { upsert: true },
      ).catch((error) => {
        if (error.code !== 11000) throw error;
      }),
    ));
    try {
      await ResourceCategoryBootstrap.create({ key: 'default-categories' });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  return ResourceCategory.find(includeDisabled ? {} : { enabled: true })
    .sort({ title: 1 })
    .lean();
}
