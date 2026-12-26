const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { Router } = require('express');
const { z } = require('zod');
const { env } = require('../config/env');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { Account } = require('../models/Account');
const { User } = require('../models/User');
const { Workspace } = require('../models/Workspace');
const { WorkspaceMember } = require('../models/WorkspaceMember');
const { recordAudit } = require('../utils/audit');
const {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require('../utils/jwt');
const { seedDefaultCategories } = require('../utils/seedWorkspace');

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  defaultCountry: z.string().length(2).default('US'),
  defaultCurrency: z.string().length(3).default('USD'),
  locale: z.string().default('en-US'),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const forgotSchema = z.object({
  email: z.string().trim().email(),
});

const resetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8).max(128),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  defaultCountry: z.string().length(2).optional(),
  defaultCurrency: z.string().length(3).optional(),
  locale: z.string().optional(),
  dateFormat: z.enum(['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD']).optional(),
  profileImage: z.string().trim().max(2048).nullable().optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
  notificationPreferences: z
    .object({
      budgetAlerts: z.boolean().optional(),
      billReminders: z.boolean().optional(),
      loanDueReminders: z.boolean().optional(),
    })
    .optional(),
});

function setRefreshCookie(res, token) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });
}

async function getUserWorkspaces(userId) {
  const memberships = await WorkspaceMember.find({ userId, status: 'active' })
    .populate('workspaceId')
    .lean();

  return memberships
    .filter((m) => m.workspaceId)
    .map((m) => {
      const ws = m.workspaceId;
      return {
        id: ws._id.toString(),
        name: ws.name,
        type: ws.type,
        baseCurrency: ws.baseCurrency,
        country: ws.country,
        isDemo: ws.isDemo,
        role: m.role,
      };
    });
}

router.post('/register', validateBody(registerSchema), async (req, res) => {
  const { name, email, password, defaultCountry, defaultCurrency, locale } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    res.status(409).json({ success: false, message: 'Email is already registered' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    defaultCountry: defaultCountry.toUpperCase(),
    defaultCurrency: defaultCurrency.toUpperCase(),
    locale,
  });

  const workspace = await Workspace.create({
    name: `${name}'s Cashbook`,
    type: 'personal',
    baseCurrency: defaultCurrency.toUpperCase(),
    country: defaultCountry.toUpperCase(),
    ownerId: user._id,
  });

  await WorkspaceMember.create({
    workspaceId: workspace._id,
    userId: user._id,
    role: 'owner',
    status: 'active',
  });

  await seedDefaultCategories(workspace._id, user._id);

  await Account.create({
    workspaceId: workspace._id,
    name: 'Primary Cash',
    type: 'cash',
    currency: defaultCurrency.toUpperCase(),
    country: defaultCountry.toUpperCase(),
    balanceMinor: 0,
    initialBalanceMinor: 0,
    createdBy: user._id,
  });

  const tokenId = crypto.randomUUID();
  const accessToken = signAccessToken({ userId: user._id.toString(), email: user.email });
  const refreshToken = signRefreshToken({ userId: user._id.toString(), tokenId });

  user.activeWorkspaceId = workspace._id;
  user.refreshTokenHashes = [hashToken(refreshToken)];
  user.lastLoginAt = new Date();
  await user.save();

  await recordAudit({
    req,
    workspaceId: workspace._id,
    userId: user._id,
    action: 'auth.register',
    entityType: 'User',
    entityId: user._id.toString(),
  });

  setRefreshCookie(res, refreshToken);
  const workspaces = await getUserWorkspaces(user._id.toString());

  res.status(201).json({
    success: true,
    data: {
      accessToken,
      refreshToken,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        defaultCountry: user.defaultCountry,
        defaultCurrency: user.defaultCurrency,
        locale: user.locale,
        theme: user.theme,
        activeWorkspaceId: workspace._id.toString(),
      },
      workspaces,
    },
  });
});

router.post('/login', validateBody(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    res.status(401).json({ success: false, message: 'Invalid email or password' });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ success: false, message: 'Invalid email or password' });
    return;
  }

  const tokenId = crypto.randomUUID();
  const accessToken = signAccessToken({ userId: user._id.toString(), email: user.email });
  const refreshToken = signRefreshToken({ userId: user._id.toString(), tokenId });

  user.refreshTokenHashes = [...user.refreshTokenHashes.slice(-4), hashToken(refreshToken)];
  user.lastLoginAt = new Date();
  await user.save();

  const workspaces = await getUserWorkspaces(user._id.toString());
  const activeWorkspaceId = user.activeWorkspaceId?.toString() || workspaces[0]?.id || undefined;

  await recordAudit({
    req,
    workspaceId: activeWorkspaceId,
    userId: user._id,
    action: 'auth.login',
    entityType: 'User',
    entityId: user._id.toString(),
  });

  setRefreshCookie(res, refreshToken);

  res.json({
    success: true,
    data: {
      accessToken,
      refreshToken,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        defaultCountry: user.defaultCountry,
        defaultCurrency: user.defaultCurrency,
        locale: user.locale,
        dateFormat: user.dateFormat || 'MM/DD/YYYY',
        profileImage: user.profileImage || '',
        theme: user.theme,
        notificationPreferences: user.notificationPreferences || {
          budgetAlerts: true,
          billReminders: true,
          loanDueReminders: true,
        },
        activeWorkspaceId,
      },
      workspaces,
    },
  });
});

router.post('/refresh', async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!token) {
    res.status(401).json({ success: false, message: 'Refresh token missing' });
    return;
  }

  try {
    const payload = verifyRefreshToken(token);
    const user = await User.findById(payload.userId);
    const tokenHash = hashToken(token);

    if (!user || !user.refreshTokenHashes.includes(tokenHash)) {
      res.status(401).json({ success: false, message: 'Refresh token revoked or invalid' });
      return;
    }

    const newTokenId = crypto.randomUUID();
    const newAccessToken = signAccessToken({ userId: user._id.toString(), email: user.email });
    const newRefreshToken = signRefreshToken({ userId: user._id.toString(), tokenId: newTokenId });

    user.refreshTokenHashes = [
      ...user.refreshTokenHashes.filter((h) => h !== tokenHash).slice(-4),
      hashToken(newRefreshToken),
    ];
    await user.save();

    setRefreshCookie(res, newRefreshToken);
    res.json({
      success: true,
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      },
    });
  } catch {
    res.status(401).json({ success: false, message: 'Invalid refresh token' });
  }
});

router.post('/logout', async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  if (token) {
    try {
      const payload = verifyRefreshToken(token);
      const tokenHash = hashToken(token);
      await User.findByIdAndUpdate(payload.userId, {
        $pull: { refreshTokenHashes: tokenHash },
      });
    } catch {
      // ignore invalid token on logout
    }
  }
  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.json({ success: true, message: 'Logged out successfully' });
});

router.post('/forgot-password', validateBody(forgotSchema), async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordTokenHash = hashToken(rawToken);
    user.resetPasswordExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    if (env.NODE_ENV === 'development') {
      res.json({
        success: true,
        message: 'If that email exists, a reset link has been generated.',
        devResetToken: rawToken,
      });
      return;
    }
  }

  res.json({
    success: true,
    message: 'If that email exists, password reset instructions have been sent.',
  });
});

router.post('/reset-password', validateBody(resetSchema), async (req, res) => {
  const { token, newPassword } = req.body;
  const tokenHash = hashToken(token);

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  });

  if (!user) {
    res.status(400).json({ success: false, message: 'Invalid or expired reset token' });
    return;
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpiresAt = undefined;
  user.refreshTokenHashes = [];
  await user.save();

  res.json({ success: true, message: 'Password has been reset successfully' });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id)
    .select('-passwordHash -refreshTokenHashes -resetPasswordTokenHash')
    .lean();

  if (!user) {
    res.status(404).json({ success: false, message: 'User not found' });
    return;
  }

  const workspaces = await getUserWorkspaces(req.user.id);
  const activeWorkspaceId = user.activeWorkspaceId?.toString() || workspaces[0]?.id || undefined;

  res.json({
    success: true,
    data: {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        defaultCountry: user.defaultCountry,
        defaultCurrency: user.defaultCurrency,
        locale: user.locale,
        dateFormat: user.dateFormat || 'MM/DD/YYYY',
        profileImage: user.profileImage || '',
        theme: user.theme,
        notificationPreferences: user.notificationPreferences || {
          budgetAlerts: true,
          billReminders: true,
          loanDueReminders: true,
        },
        activeWorkspaceId,
      },
      workspaces,
    },
  });
});

router.patch('/me', requireAuth, validateBody(updateProfileSchema), async (req, res) => {
  const updates = { ...req.body };
  if (typeof updates.defaultCountry === 'string') {
    updates.defaultCountry = updates.defaultCountry.toUpperCase();
  }
  if (typeof updates.defaultCurrency === 'string') {
    updates.defaultCurrency = updates.defaultCurrency.toUpperCase();
  }

  const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true })
    .select('-passwordHash -refreshTokenHashes -resetPasswordTokenHash')
    .lean();

  res.json({
    success: true,
    data: user
      ? {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          defaultCountry: user.defaultCountry,
          defaultCurrency: user.defaultCurrency,
          locale: user.locale,
          dateFormat: user.dateFormat || 'MM/DD/YYYY',
          profileImage: user.profileImage || '',
          theme: user.theme,
          notificationPreferences: user.notificationPreferences || {
            budgetAlerts: true,
            billReminders: true,
            loanDueReminders: true,
          },
          activeWorkspaceId: user.activeWorkspaceId?.toString(),
        }
      : null,
  });
});

router.post('/change-password', requireAuth, async (req, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: 'New password must be at least 8 characters' });
    return;
  }

  const user = await User.findById(req.user.id);
  if (!user) {
    res.status(404).json({ success: false, message: 'User not found' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!valid) {
    res.status(400).json({ success: false, message: 'Current password is incorrect' });
    return;
  }

  user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await user.save();

  await recordAudit({
    req,
    userId: user._id,
    action: 'auth.change_password',
    entityType: 'User',
    entityId: user._id.toString(),
  });

  res.json({ success: true, message: 'Password updated successfully' });
});

module.exports = router;
