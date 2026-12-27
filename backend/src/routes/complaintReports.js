const express = require('express');
const JSZip = require('jszip');
const pool = require('../config/db');

const {
  requireAuth
} = require('../middleware/auth');

const router = express.Router();

const MAX_FILES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_TOTAL_SIZE = 25 * 1024 * 1024;

const allowedMimeTypes = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'application/pdf': 'pdf'
};

router.use(requireAuth);

router.use((req, res, next) => {

  res.setHeader(
    'Cache-Control',
    'private, no-store'
  );

  res.setHeader(
    'X-Content-Type-Options',
    'nosniff'
  );

  if (req.user?.role !== 'user') {

    return res.status(403).json({
      message: 'User access only.'
    });

  }

  next();

});

function normalizeReference(value) {

  return String(value || '')
    .trim()
    .toUpperCase();

}

function validReference(reference) {

  return /^[A-Z0-9-]{1,40}$/.test(reference);

}

async function getOwnedComplaint(
  db,
  referenceId,
  userId
) {

  const result = await db.query(`

    SELECT

      id,
      reference_id,
      company_name,
      service_type,
      issue_type,
      order_reference,
      description,
      status,
      created_at,
      updated_at

    FROM complaints

    WHERE reference_id = $1
      AND user_id = $2

  `, [
    referenceId,
    userId
  ]);

  return result.rows[0];

}

// COMPLETE COMPLAINT REPORT

router.get('/case/:referenceId', async (req, res) => {

  const referenceId =
    normalizeReference(req.params.referenceId);

  if (!validReference(referenceId)) {

    return res.status(400).json({
      message: 'Invalid complaint reference.'
    });

  }

  try {

    const complaint = await getOwnedComplaint(
      pool,
      referenceId,
      req.user.id
    );

    if (!complaint) {

      return res.status(404).json({
        message: 'Complaint not found.'
      });

    }

    const [
      historyResult,
      evidenceResult,
      responseResult,
      grievanceResult
    ] = await Promise.all([

      pool.query(`

        SELECT

          id,
          event_type,
          message,
          status,
          created_at

        FROM complaint_timeline

        WHERE complaint_id = $1

        ORDER BY created_at ASC, id ASC

        LIMIT 501

      `, [complaint.id]),

      pool.query(`

        SELECT

          id,
          file_name,
          file_type,
          file_size,
          verification_status,
          created_at

        FROM complaint_evidence

        WHERE complaint_id = $1

        ORDER BY created_at ASC, id ASC

      `, [complaint.id]),

      pool.query(`

        SELECT

          r.id,
          r.response_type,
          r.response_message,
          r.resolution_details,
          r.review_status,
          r.created_at,
          r.reviewed_at,

          co.company_name,
          co.is_test

        FROM company_responses r

        JOIN complaint_assignments a
          ON a.id = r.assignment_id

        JOIN companies co
          ON co.id = a.company_id

        WHERE a.complaint_id = $1
          AND r.review_status = 'Approved'

        ORDER BY r.created_at ASC, r.id ASC

        LIMIT 201

      `, [complaint.id]),

      pool.query(`

        SELECT

          id,
          grievance_channel,
          grievance_status,
          government_reference,
          application_text,
          created_at,
          reported_at

        FROM government_grievances

        WHERE complaint_id = $1
          AND user_id = $2

        ORDER BY created_at DESC

      `, [
        complaint.id,
        req.user.id
      ])

    ]);

    return res.json({

      complaint,

      history: historyResult.rows.slice(0, 500),

      historyTruncated:
        historyResult.rows.length > 500,

      evidence: evidenceResult.rows,

      responses: responseResult.rows.slice(0, 200),

      responsesTruncated:
        responseResult.rows.length > 200,

      grievances: grievanceResult.rows

    });

  } catch (error) {

    console.error(
      'Report generation error:',
      error.message
    );

    return res.status(500).json({
      message: 'Could not generate complaint report.'
    });

  }

});

// DOWNLOAD SELECTED EVIDENCE ZIP PACKAGE

router.post(
  '/case/:referenceId/package',
  async (req, res) => {

    const referenceId =
      normalizeReference(req.params.referenceId);

    const evidenceIds = req.body?.evidenceIds;

    if (

      !validReference(referenceId) ||

      !Array.isArray(evidenceIds) ||

      evidenceIds.length < 1 ||

      evidenceIds.length > MAX_FILES ||

      !evidenceIds.every(
        id => /^[1-9][0-9]{0,17}$/.test(String(id))
      ) ||

      new Set(evidenceIds.map(String)).size
        !== evidenceIds.length

    ) {

      return res.status(400).json({
        message: 'Select between 1 and 5 valid evidence files.'
      });

    }

    let client;

    try {

      client = await pool.connect();

      await client.query(
        'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'
      );

      const complaint = await getOwnedComplaint(
        client,
        referenceId,
        req.user.id
      );

      if (!complaint) {

        await client.query('ROLLBACK');

        return res.status(404).json({
          message: 'Complaint not found.'
        });

      }

      const metadata = await client.query(`

        SELECT

          id,
          file_name,
          file_type,
          verification_status,

          OCTET_LENGTH(file_data)::INTEGER
            AS actual_size

        FROM complaint_evidence

        WHERE complaint_id = $1

          AND id = ANY($2::bigint[])

        ORDER BY id ASC

      `, [
        complaint.id,
        evidenceIds.map(String)
      ]);

      if (metadata.rowCount !== evidenceIds.length) {

        await client.query('ROLLBACK');

        return res.status(404).json({
          message: 'One or more evidence files are unavailable.'
        });

      }

      const totalSize = metadata.rows.reduce(
        (total, file) =>
          total + Number(file.actual_size || 0),
        0
      );

      const invalidFile = metadata.rows.some(file =>

        !allowedMimeTypes[file.file_type] ||

        !file.actual_size ||

        file.actual_size > MAX_FILE_SIZE

      );

      if (invalidFile || totalSize > MAX_TOTAL_SIZE) {

        await client.query('ROLLBACK');

        return res.status(400).json({
          message: 'Evidence files exceed allowed type or size limits.'
        });

      }

      const files = await client.query(`

        SELECT
          id,
          file_data

        FROM complaint_evidence

        WHERE complaint_id = $1

          AND id = ANY($2::bigint[])

      `, [
        complaint.id,
        evidenceIds.map(String)
      ]);

      await client.query('COMMIT');

      client.release();
      client = null;

      const zip = new JSZip();

      const evidenceFolder = zip.folder('evidence');

      const manifest = [

        'PARCELRAKSHAK EVIDENCE PACKAGE',

        `Complaint Reference: ${referenceId}`,

        `Company: ${complaint.company_name}`,

        `Issue: ${complaint.issue_type}`,

        `Generated: ${new Date().toISOString()}`,

        `Total Selected Files: ${metadata.rowCount}`,

        '',

        'EVIDENCE ATTACHMENT INDEX',

        ''

      ];

      for (const file of metadata.rows) {

        const binary = files.rows.find(
          item => String(item.id) === String(file.id)
        );

        const extension =
          allowedMimeTypes[file.file_type];

        const safeName =
          `evidence-${file.id}.${extension}`;

        evidenceFolder.file(
          safeName,
          binary.file_data
        );

        manifest.push(

          `Package File: ${safeName}`,

          `Original Name: ${file.file_name}`,

          `File Type: ${file.file_type}`,

          `Size: ${file.actual_size} bytes`,

          `Verification Status: ${file.verification_status}`,

          ''

        );

      }

      manifest.push(

        'IMPORTANT:',

        'Review every selected evidence file before sharing.',

        'Verification status reflects ParcelRakshak internal review.',

        'This package has not been submitted to a government portal.'

      );

      zip.file(
        'Evidence-Index.txt',
        manifest.join('\n')
      );

      const archive = await zip.generateAsync({

        type: 'nodebuffer',

        compression: 'STORE'

      });

      res.attachment(
        `ParcelRakshak-${referenceId}-Evidence.zip`
      );

      res.type('application/zip');

      return res.send(archive);

    } catch (error) {

      if (client) {
        await client.query('ROLLBACK').catch(() => {});
      }

      console.error(
        'Evidence package error:',
        error.message
      );

      return res.status(500).json({
        message: 'Could not generate evidence package.'
      });

    } finally {

      if (client) client.release();

    }

  }
);

module.exports = router;