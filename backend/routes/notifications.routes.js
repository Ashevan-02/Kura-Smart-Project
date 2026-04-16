const router = require('express').Router();
const NotificationsController = require('../controllers/notifications.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/',                       NotificationsController.list);
router.patch('/read-all',             NotificationsController.markAllRead);
router.patch('/:notificationId/read', NotificationsController.markRead);

module.exports = router;
