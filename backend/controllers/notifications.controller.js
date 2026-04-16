const Notification = require('../models/Notification.model');
const User = require('../models/User.model');

const NotificationsController = {
  async list(req, res, next) {
    try {
      const rows = await Notification.findAll(req.parentId);
      res.json({ data: rows });
    } catch (err) { next(err); }
  },

  async markRead(req, res, next) {
    try {
      const n = await Notification.markRead(req.params.notificationId, req.parentId);
      if (!n) return res.status(404).json({ error: 'Notification not found' });
      res.json({ data: n });
    } catch (err) { next(err); }
  },

  async markAllRead(req, res, next) {
    try {
      await Notification.markAllRead(req.parentId);
      res.json({ message: 'All notifications marked as read' });
    } catch (err) { next(err); }
  },

  async getPreferences(req, res, next) {
    try {
      const parent = await User.findById(req.parentId);
      res.json({ data: { preferred_language: parent.preferred_language } });
    } catch (err) { next(err); }
  },

  async updatePreferences(req, res, next) {
    try {
      const updated = await User.update(req.parentId, { preferred_language: req.body.preferred_language });
      res.json({ data: updated });
    } catch (err) { next(err); }
  },
};

module.exports = NotificationsController;
