const AuditLog = require('../models/AuditLog');

/**
 * Log an auditable action. Never pass passwords or secrets in safeMetadata.
 */
const logAudit = async (actorId, action, entityType, entityId, safeMetadata = {}) => {
  try {
    await AuditLog.create({ actorId, action, entityType, entityId, safeMetadata });
  } catch (err) {
    // Audit failures should not break the main flow
    console.error('Audit log write failed:', err.message);
  }
};

module.exports = { logAudit };
