const mongoose = require('mongoose');
const { Workspace } = require('../models/Workspace');
const { WorkspaceMember } = require('../models/WorkspaceMember');

const ROLE_WEIGHT = {
  viewer: 1,
  member: 2,
  admin: 3,
  owner: 4,
};

function requireWorkspace(minRole = 'viewer') {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Authentication required' });
        return;
      }

      const rawId =
        req.headers['x-workspace-id'] ||
        req.params.workspaceId ||
        req.query.workspaceId;

      if (!rawId || !mongoose.Types.ObjectId.isValid(rawId)) {
        res.status(400).json({ success: false, message: 'Valid workspace ID is required' });
        return;
      }

      const membership = await WorkspaceMember.findOne({
        workspaceId: rawId,
        userId: req.user.id,
        status: 'active',
      }).lean();

      if (!membership) {
        res.status(403).json({
          success: false,
          message: 'Access denied: you are not an active member of this workspace',
        });
        return;
      }

      if (ROLE_WEIGHT[membership.role] < ROLE_WEIGHT[minRole]) {
        res.status(403).json({
          success: false,
          message: `Insufficient permissions: ${minRole} role or higher required`,
        });
        return;
      }

      const workspace = await Workspace.findById(rawId).select('baseCurrency country').lean();
      if (!workspace) {
        res.status(404).json({ success: false, message: 'Workspace not found' });
        return;
      }

      req.workspace = {
        id: rawId,
        role: membership.role,
        baseCurrency: workspace.baseCurrency,
        country: workspace.country,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { requireWorkspace };
