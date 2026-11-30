const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { uploadDocument, downloadDocument } = require('../controllers/documentController');

// Download route
router.get('/:id/download', authenticate, downloadDocument);

module.exports = router;
