const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const auth = require('../middleware/auth');
const db = require('../models/db');

const router = express.Router();

// All routes in this file require authentication
router.use(auth);

// Configure multer for file uploads
const uploadsDir = path.join(__dirname, '..', '..', 'uploads');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename: uuid + original extension
    const ext = path.extname(file.originalname);
    const uniqueName = `${uuidv4()}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max file size
  },
  fileFilter: (req, file, cb) => {
    // Allow common document types
    const allowedMimes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/jpeg',
      'image/png',
      'image/gif',
      'text/plain',
      'text/csv',
    ];

    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} is not allowed.`), false);
    }
  },
});

/**
 * POST /api/documents/upload
 * Upload a document file associated with a business.
 * Body (multipart/form-data): file, businessId, docType, description
 * Returns: { document }
 */
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    const { businessId, docType, description } = req.body;

    if (!businessId) {
      // Clean up uploaded file if validation fails
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Business ID is required.' });
    }

    // Validate docType
    const validDocTypes = [
      'operating-agreement',
      'articles-of-incorporation',
      'bylaws',
      'meeting-minutes',
      'tax-return',
      'other',
    ];

    if (docType && !validDocTypes.includes(docType)) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        error: `Invalid document type. Must be one of: ${validDocTypes.join(', ')}`,
      });
    }

    // Verify the business exists and belongs to the user
    const business = await db.businesses.findOne({
      _id: businessId,
      userId: req.user._id,
    });

    if (!business) {
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Business not found.' });
    }

    // Save file metadata to documents datastore
    const document = await db.documents.insert({
      businessId,
      userId: req.user._id,
      docType: docType || 'other',
      description: description || '',
      originalName: req.file.originalname,
      fileName: req.file.filename,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    return res.status(201).json({ document });
  } catch (error) {
    // Clean up file on error if it was uploaded
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkErr) {
        // Ignore cleanup errors
      }
    }

    if (error.message && error.message.includes('File type')) {
      return res.status(400).json({ error: error.message });
    }

    console.error('Upload document error:', error);
    return res.status(500).json({ error: 'Server error uploading document.' });
  }
});

/**
 * GET /api/documents/business/:businessId
 * List all documents for a specific business.
 * Returns: { documents }
 */
router.get('/business/:businessId', async (req, res) => {
  try {
    // Verify the business belongs to the user
    const business = await db.businesses.findOne({
      _id: req.params.businessId,
      userId: req.user._id,
    });

    if (!business) {
      return res.status(404).json({ error: 'Business not found.' });
    }

    const documents = await db.documents.find({
      businessId: req.params.businessId,
      userId: req.user._id,
    });

    // Sort by creation date descending (newest first)
    documents.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return res.json({ documents });
  } catch (error) {
    console.error('List documents error:', error);
    return res.status(500).json({ error: 'Server error fetching documents.' });
  }
});

/**
 * GET /api/documents/:id/download
 * Download a document file.
 * Returns: file stream
 */
router.get('/:id/download', async (req, res) => {
  try {
    const document = await db.documents.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    // Check if the file exists on disk
    if (!fs.existsSync(document.filePath)) {
      return res.status(404).json({ error: 'File not found on disk.' });
    }

    // Set headers for file download
    res.setHeader('Content-Disposition', `attachment; filename="${document.originalName}"`);
    res.setHeader('Content-Type', document.mimeType);

    // Stream the file
    const fileStream = fs.createReadStream(document.filePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Download document error:', error);
    return res.status(500).json({ error: 'Server error downloading document.' });
  }
});

/**
 * DELETE /api/documents/:id
 * Delete a document (both file and database record).
 * Returns: { message }
 */
router.delete('/:id', async (req, res) => {
  try {
    const document = await db.documents.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    // Delete the file from disk
    if (document.filePath && fs.existsSync(document.filePath)) {
      fs.unlinkSync(document.filePath);
    }

    // Delete the database record
    await db.documents.remove({ _id: req.params.id });

    return res.json({ message: 'Document deleted successfully.' });
  } catch (error) {
    console.error('Delete document error:', error);
    return res.status(500).json({ error: 'Server error deleting document.' });
  }
});

module.exports = router;
