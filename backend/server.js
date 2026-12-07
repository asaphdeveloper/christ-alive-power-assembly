import app from './app.js';
import dotenv from 'dotenv';
import { connectDatabase } from './config/database.js';
import Notification from './models/notification.model.js';
import { startAttendanceReminderScheduler } from './services/attendanceReminderScheduler.js';

dotenv.config({ path: './.env' });

const startServer = async () => {
  try {
    await connectDatabase();
    await Notification.init();

    const PORT = process.env.PORT || 8000;
    app.listen(PORT, () => {
      startAttendanceReminderScheduler();
      console.log(
        `Server is listening on port ${PORT} (${process.env.NODE_ENV})`,
      );
    });
  } catch (error) {
    console.error('Database connection failed:', error.message);
    process.exit(1);
  }
};

startServer();
