const { Router } = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { requireWorkspace } = require('../middleware/workspace');
const { Account } = require('../models/Account');
const { AuditLog } = require('../models/AuditLog');
const { Notification } = require('../models/Notification');
const { User } = require('../models/User');
const { Workspace } = require('../models/Workspace');
const { WorkspaceMember } = require('../models/WorkspaceMember');
const { recordAudit } = require('../utils/audit');
const { seedDefaultCategories } = require('../utils/seedWorkspace');

const router = Router();

const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  type: z.enum(['personal', 'family', 'business']).default('family'),
  baseCurrency: z.string().length(3).default('USD'),
  country: z.string().length(2).default('US'),
});

const updateWorkspaceSchema = createWorkspaceSchema.partial();

const inviteSchema = z.object({
  email: z.string().trim().email(),
  role: z.enum(['admin', 'member', 'viewer']).default('member'),
});

const updateMemberRoleSchema = z.object({
  role: z.enum(['admin', 'member', 'viewer']),
  status: z.enum(['active', 'suspended']).optional(),
});

router.use(requireAuth);

router.get('/', async (req, res) => {
  const memberships = await WorkspaceMember.find({
    userId: req.user.id,
    status: 'active',
  })
    .populate('workspaceId')
    .lean();

  const data = memberships
    .filter((m) => m.workspaceId)
    .map((m) => {
      const ws = m.workspaceId;
      return {
        id: ws._id.toString(),
        name: ws.name,
        description: ws.description,
        type: ws.type,
        baseCurrency: ws.baseCurrency,
        country: ws.country,
        isDemo: ws.isDemo,
        role: m.role,
      };
    });

  res.json({ success: true, data });
});

router.post('/', validateBody(createWorkspaceSchema), async (req, res) => {
  const { name, description, type, baseCurrency, country } = req.body;
  const workspace = await Workspace.create({
    name,
    description,
    type,
    baseCurrency: baseCurrency.toUpperCase(),
    country: country.toUpperCase(),
    ownerId: req.user.id,
  });

  await WorkspaceMember.create({
    workspaceId: workspace._id,
    userId: req.user.id,
    role: 'owner',
    status: 'active',
  });

  await seedDefaultCategories(workspace._id, workspace.ownerId);

  await Account.create({
    workspaceId: workspace._id,
    name: 'Primary Cash',
    type: 'cash',
    currency: workspace.baseCurrency,
    country: workspace.country,
    balanceMinor: 0,
    initialBalanceMinor: 0,
    createdBy: workspace.ownerId,
  });

  await User.findByIdAndUpdate(req.user.id, { activeWorkspaceId: workspace._id });

  await recordAudit({
    req,
    workspaceId: workspace._id,
    userId: req.user.id,
    action: 'workspace.create',
    entityType: 'Workspace',
    entityId: workspace._id.toString(),
    details: { name, baseCurrency: workspace.baseCurrency },
  });

  res.status(201).json({
    success: true,
    data: {
      id: workspace._id.toString(),
      name: workspace.name,
      description: workspace.description,
      type: workspace.type,
      baseCurrency: workspace.baseCurrency,
      country: workspace.country,
      role: 'owner',
    },
  });
});

router.post('/:workspaceId/switch', requireWorkspace('viewer'), async (req, res) => {
  await User.findByIdAndUpdate(req.user.id, { activeWorkspaceId: req.workspace.id });
  res.json({ success: true, data: { activeWorkspaceId: req.workspace.id } });
});

router.patch('/:workspaceId', requireWorkspace('admin'), validateBody(updateWorkspaceSchema), async (req, res) => {
  const updates = { ...req.body };
  if (typeof updates.baseCurrency === 'string') {
    updates.baseCurrency = updates.baseCurrency.toUpperCase();
  }
  if (typeof updates.country === 'string') {
    updates.country = updates.country.toUpperCase();
  }

  const updated = await Workspace.findByIdAndUpdate(req.workspace.id, updates, { new: true }).lean();

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'workspace.update',
    entityType: 'Workspace',
    entityId: req.workspace.id,
    details: updates,
  });

  res.json({ success: true, data: updated });
});

router.get('/:workspaceId/members', requireWorkspace('viewer'), async (req, res) => {
  const members = await WorkspaceMember.find({ workspaceId: req.workspace.id })
    .populate('userId', 'name email defaultCountry defaultCurrency')
    .populate('invitedBy', 'name email')
    .sort({ createdAt: 1 })
    .lean();

  res.json({ success: true, data: members });
});

router.post('/:workspaceId/members/invite', requireWorkspace('admin'), validateBody(inviteSchema), async (req, res) => {
  const { email, role } = req.body;
  const invitedUser = await User.findOne({ email: email.toLowerCase() });

  if (!invitedUser) {
    res.status(404).json({
      success: false,
      message: 'No registered user found with that email. Ask them to register first.',
    });
    return;
  }

  const existing = await WorkspaceMember.findOne({
    workspaceId: req.workspace.id,
    userId: invitedUser._id,
  });

  if (existing) {
    res.status(409).json({ success: false, message: 'User is already a member of this workspace' });
    return;
  }

  const member = await WorkspaceMember.create({
    workspaceId: req.workspace.id,
    userId: invitedUser._id,
    role,
    invitedBy: req.user.id,
    status: 'active',
  });

  await Notification.create({
    workspaceId: req.workspace.id,
    userId: invitedUser._id,
    type: 'member_invite',
    title: 'Added to Workspace',
    message: `${req.user.name} added you to a workspace with role "${role}".`,
    link: '/members',
  });

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'workspace.member_invite',
    entityType: 'WorkspaceMember',
    entityId: member._id.toString(),
    details: { email, role },
  });

  const populated = await WorkspaceMember.findById(member._id)
    .populate('userId', 'name email defaultCountry defaultCurrency')
    .lean();

  res.status(201).json({ success: true, data: populated });
});

router.patch('/:workspaceId/members/:memberId', requireWorkspace('admin'), validateBody(updateMemberRoleSchema), async (req, res) => {
  const member = await WorkspaceMember.findOne({
    _id: req.params.memberId,
    workspaceId: req.workspace.id,
  });

  if (!member) {
    res.status(404).json({ success: false, message: 'Member not found' });
    return;
  }

  if (member.role === 'owner') {
    res.status(400).json({ success: false, message: 'Cannot modify the workspace owner role' });
    return;
  }

  member.role = req.body.role;
  if (req.body.status) member.status = req.body.status;
  await member.save();

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'workspace.member_update',
    entityType: 'WorkspaceMember',
    entityId: member._id.toString(),
    details: req.body,
  });

  res.json({ success: true, data: member });
});

router.delete('/:workspaceId/members/:memberId', requireWorkspace('admin'), async (req, res) => {
  const member = await WorkspaceMember.findOne({
    _id: req.params.memberId,
    workspaceId: req.workspace.id,
  });

  if (!member) {
    res.status(404).json({ success: false, message: 'Member not found' });
    return;
  }

  if (member.role === 'owner') {
    res.status(400).json({ success: false, message: 'Cannot remove the workspace owner' });
    return;
  }

  await member.deleteOne();

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'workspace.member_remove',
    entityType: 'WorkspaceMember',
    entityId: String(req.params.memberId),
  });

  res.json({ success: true, message: 'Member removed' });
});

router.get('/:workspaceId/audit-logs', requireWorkspace('admin'), async (req, res) => {
  const logs = await AuditLog.find({ workspaceId: req.workspace.id })
    .populate('userId', 'name email')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.json({ success: true, data: logs });
});

module.exports = router;
