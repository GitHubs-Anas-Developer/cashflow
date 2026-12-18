const { AuditLog } = require('../models/AuditLog');

async function recordAudit({ req, workspaceId, userId, action, entityType, entityId, details }) {
  try {
    await AuditLog.create({
      workspaceId,
      userId,
      action,
      entityType,
      entityId,
      details,
      ipAddress: req?.ip,
      userAgent: req?.get('user-agent'),
    });
  } catch (err) {
    console.error('Audit log write failed:', err);
  }
}

module.exports = { recordAudit };
