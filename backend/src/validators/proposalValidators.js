const { body, query } = require('express-validator');

const createProposalValidation = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Title is required.')
    .isLength({ max: 200 })
    .withMessage('Title must be at most 200 characters.'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 5000 })
    .withMessage('Description must be at most 5000 characters.'),
  body('category').optional().trim(),
  body('budget')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Budget must be a positive number.'),
  body('duration')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Duration must be a non-negative integer.'),
  body('teamSize')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Team size must be at least 1.'),
  body('teamExperience')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Team experience must be non-negative.'),
  body('expectedROI')
    .optional()
    .isFloat()
    .withMessage('Expected ROI must be a number.'),
  body('innovationScore')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Innovation score must be between 1 and 10.'),
  body('riskLevel').optional().trim(),
  body('previousProjects')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Previous projects must be non-negative.'),
  body('grantType').optional().trim(),
];

const updateProposalValidation = [
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Title cannot be empty.')
    .isLength({ max: 200 })
    .withMessage('Title must be at most 200 characters.'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 5000 })
    .withMessage('Description must be at most 5000 characters.'),
  body('category').optional().trim(),
  body('budget')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Budget must be a positive number.'),
  body('duration')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Duration must be a non-negative integer.'),
  body('teamSize')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Team size must be at least 1.'),
  body('teamExperience')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Team experience must be non-negative.'),
  body('expectedROI')
    .optional()
    .isFloat()
    .withMessage('Expected ROI must be a number.'),
  body('innovationScore')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Innovation score must be between 1 and 10.'),
  body('riskLevel').optional().trim(),
  body('previousProjects')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Previous projects must be non-negative.'),
  body('grantType').optional().trim(),
];

const paginationValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer.'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100.'),
  query('status').optional().trim(),
];

const decisionValidation = [
  body('decision')
    .notEmpty()
    .withMessage('Decision is required.')
    .isIn(['APPROVED', 'REJECTED'])
    .withMessage('Decision must be APPROVED or REJECTED.'),
  body('rationale')
    .trim()
    .notEmpty()
    .withMessage('Rationale is required.'),
];

const commentValidation = [
  body('text')
    .trim()
    .notEmpty()
    .withMessage('Comment text is required.')
    .isLength({ max: 2000 })
    .withMessage('Comment must be at most 2000 characters.'),
];

const assignReviewerValidation = [
  body('reviewerId')
    .notEmpty()
    .withMessage('Reviewer ID is required.')
    .isMongoId()
    .withMessage('Reviewer ID must be a valid ID.'),
];

module.exports = {
  createProposalValidation,
  updateProposalValidation,
  paginationValidation,
  decisionValidation,
  commentValidation,
  assignReviewerValidation,
};
