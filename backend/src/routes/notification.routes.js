const { Router } = require('express');
const { requireAuth } = require('../middleware/auth');
const { requireWorkspace } = require('../middleware/workspace');
const { Notification } = require('../models/Notification');

const router = Router();
router.use(requireAuth);

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const notifications = await Notification.find({
    workspaceId: req.workspace.id,
    $or: [{ userId: null }, { userId: req.user.id }],
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.json({ success: true, data: notifications });
});

router.patch('/:id/read', requireWorkspace('viewer'), async (req, res) => {
  const updated = await Notification.findOneAndUpdate(
    { _id: req.params.id, workspaceId: req.workspace.id },
    { isRead: true },
    { new: true }
  );
  res.json({ success: true, data: updated });
});

router.post('/read-all', requireWorkspace('viewer'), async (req, res) => {
  await Notification.updateMany(
    { workspaceId: req.workspace.id, isRead: false },
    { isRead: true }
  );
  res.json({ success: true, message: 'All notifications marked as read' });
});

module.exports = router;
