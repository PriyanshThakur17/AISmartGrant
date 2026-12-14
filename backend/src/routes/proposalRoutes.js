const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { validate } = require('../middleware/validate');
const upload = require('../middleware/upload');
const { uploadDocument } = require('../controllers/documentController');
const {
  createProposalValidation,
  updateProposalValidation,
  paginationValidation,
  decisionValidation,
  commentValidation,
  assignReviewerValidation,
} = require('../validators/proposalValidators');
const {
  createProposal,
  getProposals,
  getProposal,
  updateProposal,
  submitProposal,
  assignReviewer,
  addComment,
  makeDecision,
  getPrediction,
  getReview,
  getDecisionPdf,
  deleteProposal,
} = require('../controllers/proposalController');

// All proposal routes require authentication
router.use(authenticate);

// CRUD
router.post('/', authorize('applicant', 'admin'), createProposalValidation, validate, createProposal);
router.get('/', paginationValidation, validate, getProposals);
router.get('/:id', getProposal);
router.put('/:id', updateProposalValidation, validate, updateProposal);
router.patch('/:id', updateProposalValidation, validate, updateProposal);

// Query details
router.get('/:id/prediction', getPrediction);
router.get('/:id/review', getReview);
router.get('/:id/decision-pdf', getDecisionPdf);

// Documents upload
router.post('/:id/documents', upload.single('file'), uploadDocument);

// Status lifecycle
router.post('/:id/submit', authorize('applicant', 'admin'), submitProposal);
router.post('/:id/assign', authorize('admin'), assignReviewerValidation, validate, assignReviewer);
router.post('/:id/comments', commentValidation, validate, addComment);
router.post('/:id/decision', authorize('reviewer', 'admin'), decisionValidation, validate, makeDecision);

// Admin: delete proposal
router.delete('/:id', authorize('admin'), deleteProposal);

module.exports = router;
