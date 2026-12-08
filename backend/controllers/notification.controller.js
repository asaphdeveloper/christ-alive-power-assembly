import mongoose from 'mongoose';
import Notification from '../models/notification.model.js';
import AppError from '../utils/appError.js';

export const getNotifications = async (req, res, next) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipient: req.admin._id })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      Notification.countDocuments({ recipient: req.admin._id, readAt: null }),
    ]);
    res.status(200).json({
      status: 'success',
      data: {
        notifications: notifications.map((notification) => ({
          id: String(notification._id),
          type: notification.type,
          title: notification.title,
          message: notification.message,
          link: notification.link,
          readAt: notification.readAt,
          createdAt: notification.createdAt,
        })),
        unreadCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAllNotifications = async (req, res, next) => {
  try {
    const result = await Notification.deleteMany({ recipient: req.admin._id });
    res.status(200).json({
      status: 'success',
      data: { deletedCount: result.deletedCount },
    });
  } catch (error) {
    next(error);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return next(new AppError('Invalid notification ID', 400));
    }
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.admin._id, readAt: null },
      { $set: { readAt: new Date() } },
      { returnDocument: 'after' },
    ).lean();
    if (notification) {
      return res.status(200).json({ status: 'success', data: { readAt: notification.readAt } });
    }
    const existing = await Notification.exists({ _id: req.params.id, recipient: req.admin._id });
    if (!existing) return next(new AppError('Notification not found', 404));
    res.status(200).json({ status: 'success', data: { alreadyRead: true } });
  } catch (error) {
    next(error);
  }
};

export const markAllNotificationsRead = async (req, res, next) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.admin._id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    res.status(200).json({
      status: 'success',
      data: { modifiedCount: result.modifiedCount },
    });
  } catch (error) {
    next(error);
  }
};
