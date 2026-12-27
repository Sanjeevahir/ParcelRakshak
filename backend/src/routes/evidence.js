
const express = require('express');
const multer = require('multer');
const path = require('path');
const pool = require('../config/db');

const {
  requireAuth,
  requireOfficial
} = require('../middleware/auth');

const router = express.Router();

const MAX_SIZE = 5 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_SIZE,
    files: 1,
    fields: 0,
    parts: 1
  }
}).single('evidence');

// Identify the file type from its header
function detectFileType(buffer) {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    )
  ) {
    return 'image/png';
  }

  if (
    buffer.length >= 3 &&
    buffer[0] === 255 &&
    buffer[1] === 216 &&
    buffer[2] === 255
  ) {
    return 'image/jpeg';
  }

  if (buffer.subarray(0, 5).toString() === '%PDF-') {
    return 'application/pdf';
  }

  return null;
}

// Verify complaint access
router.use('/:referenceId', requireAuth, async (req, res, next) => {
  try {
    const referenceId = req.params.referenceId.trim().toUpperCase();

    const result = await pool.query(
      `SELECT id, user_id
       FROM complaints
       WHERE reference_id = $1
       AND (user_id = $2 OR $3::boolean = TRUE)`,
      [
        referenceId,
        req.user.id,
        req.user.role === 'official'
      ]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: 'Complaint not found or access denied.'
      });
    }

    req.evidenceComplaint = result.rows[0];
    next();

  } catch (error) {
    console.error('Evidence access error:', error.message);

    return res.status(500).json({
      message: 'Could not verify complaint access.'
    });
  }
});

// Upload evidence
router.post('/:referenceId', (req, res, next) => {
  if (req.user.role === 'official') {
    return res.status(403).json({
      message: 'Only complaint owners can upload evidence.'
    });
  }

  upload(req, res, error => {
    if (error) {
      return res.status(
        error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      ).json({
        message: 'Upload one valid file, maximum 5 MB.'
      });
    }

    next();
  });
}, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      message: 'Please select an evidence file.'
    });
  }

  const fileType = detectFileType(req.file.buffer);

  const allowedExtensions = {
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
    'application/pdf': ['.pdf']
  };

  const extension = path.extname(
    req.file.originalname
  ).toLowerCase();

  if (
    !fileType ||
    !allowedExtensions[fileType].includes(extension) ||
    req.file.mimetype !== fileType
  ) {
    return res.status(400).json({
      message: 'Only valid JPG, JPEG, PNG and PDF files are allowed.'
    });
  }

  const fileName = path.basename(req.file.originalname)
    .replace(/[^a-zA-Z0-9._ -]/g, '_')
    .slice(0, 200);

  let client;

  try {
    client = await pool.connect();

    await client.query('BEGIN');

    // Lock complaint to prevent concurrent uploads exceeding the limit
    await client.query(
      'SELECT id FROM complaints WHERE id = $1 FOR UPDATE',
      [req.evidenceComplaint.id]
    );

    const count = await client.query(
      `SELECT COUNT(*) AS total
       FROM complaint_evidence
       WHERE complaint_id = $1`,
      [req.evidenceComplaint.id]
    );

    if (Number(count.rows[0].total) >= 5) {
      await client.query('ROLLBACK');

      return res.status(400).json({
        message: 'Maximum 5 evidence files per complaint.'
      });
    }

    const result = await client.query(
      `INSERT INTO complaint_evidence (
        complaint_id,
        uploaded_by,
        file_name,
        file_type,
        file_size,
        file_data
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, file_name, file_type,
        file_size, verification_status, created_at`,
      [
        req.evidenceComplaint.id,
        req.user.id,
        fileName,
        fileType,
        req.file.size,
        req.file.buffer
      ]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      message: 'Evidence uploaded successfully.',
      evidence: result.rows[0]
    });

  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }

    console.error('Evidence upload error:', error.message);

    return res.status(500).json({
      message: 'Could not save evidence.'
    });

  } finally {
    if (client) client.release();
  }
});

// Get complaint evidence list
router.get('/:referenceId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, file_name, file_type, file_size,
              verification_status, created_at, reviewed_at
       FROM complaint_evidence
       WHERE complaint_id = $1
       ORDER BY created_at DESC`,
      [req.evidenceComplaint.id]
    );

    return res.json({
      evidence: result.rows
    });

  } catch (error) {
    console.error('Evidence list error:', error.message);

    return res.status(500).json({
      message: 'Could not load evidence.'
    });
  }
});

// Download evidence
router.get('/:referenceId/:fileId/download', async (req, res) => {
  if (!/^[0-9]{1,18}$/.test(req.params.fileId)) {
    return res.status(400).json({
      message: 'Invalid file ID.'
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, file_type, file_data
       FROM complaint_evidence
       WHERE id = $1 AND complaint_id = $2`,
      [
        req.params.fileId,
        req.evidenceComplaint.id
      ]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: 'Evidence not found.'
      });
    }

    const file = result.rows[0];

    const extensions = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'application/pdf': '.pdf'
    };

    res.attachment(
      `evidence-${file.id}${extensions[file.file_type] || '.bin'}`
    );

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');

    return res.send(file.file_data);

  } catch (error) {
    console.error('Evidence download error:', error.message);

    return res.status(500).json({
      message: 'Could not download evidence.'
    });
  }
});

// Official: verify or reject evidence
router.patch(
  '/:referenceId/:fileId/verify',
  requireOfficial,
  async (req, res) => {

    const status = req.body?.status;

    if (
      !['Verified', 'Rejected', 'Pending'].includes(status) ||
      !/^[0-9]{1,18}$/.test(req.params.fileId)
    ) {
      return res.status(400).json({
        message: 'Invalid verification request.'
      });
    }

    try {
      const result = await pool.query(
        `UPDATE complaint_evidence
         SET verification_status = $1,
             reviewed_by = $2,
             reviewed_at = NOW()
         WHERE id = $3 AND complaint_id = $4
         RETURNING id, verification_status, reviewed_at`,
        [
          status,
          req.user.id,
          req.params.fileId,
          req.evidenceComplaint.id
        ]
      );

      if (!result.rowCount) {
        return res.status(404).json({
          message: 'Evidence not found.'
        });
      }

      return res.json({
        message: 'Evidence verification updated.',
        evidence: result.rows[0]
      });

    } catch (error) {
      console.error('Evidence verification error:', error.message);

      return res.status(500).json({
        message: 'Could not update verification.'
      });
    }
  }
);

module.exports = router;
