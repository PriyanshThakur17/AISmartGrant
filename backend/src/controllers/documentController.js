const path = require('path');
const fs = require('fs');
const Proposal = require('../models/Proposal');
const Document = require('../models/Document');
const config = require('../config');
const { success, error } = require('../utils/response');
const { logAudit } = require('../services/auditService');

/**
 * POST /api/proposals/:id/documents
 * Upload a document to a proposal.
 */
const uploadDocument = async (req, res) => {
  try {
    if (req.fileValidationError) {
      return error(res, 'INVALID_FILE_TYPE', req.fileValidationError, 400);
    }
    if (!req.file) {
      return error(res, 'NO_FILE', 'No file uploaded.', 400);
    }

    const proposal = await Proposal.findById(req.params.id);
    if (!proposal) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      return error(res, 'NOT_FOUND', 'Proposal not found.', 404);
    }

    // Object-level permission: only the authoring applicant can upload documents
    const isOwner = proposal.applicantId.toString() === req.user.id;
    if (!isOwner) {
      fs.unlinkSync(req.file.path);
      return error(res, 'FORBIDDEN', 'Only the applicant who authored this proposal can upload supporting documents.', 403);
    }

    const doc = await Document.create({
      proposalId: proposal._id,
      storageKey: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedBy: req.user.id,
    });

    // Add reference to proposal
    proposal.documentRefs.push(doc._id);
    await proposal.save();

    await logAudit(req.user.id, 'DOCUMENT_UPLOADED', 'Document', doc._id, {
      proposalId: proposal._id.toString(),
      originalName: doc.originalName,
    });

    return success(res, { document: doc }, 201);
  } catch (err) {
    console.error('uploadDocument error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to upload document.', 500);
  }
};

/**
 * GET /api/documents/:id/download
 * Stream file download with access check.
 */
const downloadDocument = async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      return error(res, 'NOT_FOUND', 'Document not found.', 404);
    }

    const proposal = await Proposal.findById(doc.proposalId);
    if (!proposal) {
      return error(res, 'NOT_FOUND', 'Associated proposal not found.', 404);
    }

    // Object-level permission check
    const isOwner = proposal.applicantId.toString() === req.user.id;
    const isAssignedReviewer = proposal.assignedReviewerId &&
      proposal.assignedReviewerId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAssignedReviewer && !isAdmin) {
      return error(res, 'FORBIDDEN', 'You do not have access to this document.', 403);
    }

    const filePath = path.resolve(config.uploadDir, doc.storageKey);
    if (!fs.existsSync(filePath)) {
      return error(res, 'FILE_NOT_FOUND', 'File not found on server.', 404);
    }

    res.setHeader('Content-Disposition', `attachment; filename="${doc.originalName}"`);
    res.setHeader('Content-Type', doc.mimeType);

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  } catch (err) {
    console.error('downloadDocument error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to download document.', 500);
  }
};

module.exports = { uploadDocument, downloadDocument };
