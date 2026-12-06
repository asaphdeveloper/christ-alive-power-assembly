import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Admin from '../models/admin.model.js';

dotenv.config({ path: './.env' });

const createHeadOfMedia = async () => {
  try {
    const environment = process.env.NODE_ENV || 'development';
    const connectionString = process.env.MONGODB_URI || (
      environment === 'production'
        ? process.env.DATABASE_PRODUCTION
        : process.env.DATABASE_DEVELOPMENT
    );
    if (!connectionString) {
      throw new Error(`Set MONGODB_URI or DATABASE_${environment === 'production' ? 'PRODUCTION' : 'DEVELOPMENT'} in backend/.env.`);
    }

    const initialAdminName = process.env.INITIAL_HEAD_OF_MEDIA_NAME;
    const initialAdminUsername = process.env.INITIAL_HEAD_OF_MEDIA_USERNAME;
    const initialAdminPassword = process.env.INITIAL_HEAD_OF_MEDIA_PASSWORD;
    if (!initialAdminName || !initialAdminUsername || !initialAdminPassword) {
      throw new Error(
        'Set INITIAL_HEAD_OF_MEDIA_NAME, INITIAL_HEAD_OF_MEDIA_USERNAME, and INITIAL_HEAD_OF_MEDIA_PASSWORD in backend/.env.',
      );
    }

    await mongoose.connect(connectionString);

    const legacyEmailIndex = (await Admin.collection.indexes()).find(
      (index) => index.key?.email === 1,
    );
    if (legacyEmailIndex) {
      await Admin.collection.dropIndex(legacyEmailIndex.name);
      console.log(`Removed obsolete admin index: ${legacyEmailIndex.name}.`);
    }

    const existingAdmin = await Admin.findOne({ role: 'head-of-media' });
    if (existingAdmin) {
      console.log('A Head Of Media account already exists.');
      return;
    }

    const username = initialAdminUsername.trim().toLowerCase();
    if (await Admin.exists({ username })) {
      throw new Error('This email already belongs to another admin.');
    }

    await Admin.create({
      name: initialAdminName.trim(),
      username,
      role: 'head-of-media',
      password: initialAdminPassword,
    });

    console.log('Head Of Media account created successfully.');
  } catch (error) {
    console.error('Head Of Media creation failed:', error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  }
};

createHeadOfMedia();
