
const express = require('express');

const {
  randomBytes,
  createHash,
  scrypt,
  timingSafeEqual
} = require('crypto');

const { promisify } = require('util');
const pool = require('../config/db');

const {
  requireAuth,
  requireOfficial
} = require('../middleware/auth');

const router = express.Router();

const scryptAsync = promisify(scrypt);

const loginAttempts = new Map();

router.use((req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});

// Hash passwords using scrypt
async function hashPassword(password) {
  const salt = randomBytes(16);

  const hash = await scryptAsync(
    password,
    salt,
    64
  );

  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

// Verify password
async function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split(':');

  const validFormat =
    parts.length === 2 &&
    /^[a-f0-9]{32}$/i.test(parts[0]) &&
    /^[a-f0-9]{128}$/i.test(parts[1]);

  const salt = validFormat
    ? Buffer.from(parts[0], 'hex')
    : Buffer.alloc(16);

  const expected = validFormat
    ? Buffer.from(parts[1], 'hex')
    : Buffer.alloc(64);

  const actual = await scryptAsync(
    password,
    salt,
    64
  );

  return validFormat &&
    timingSafeEqual(actual, expected);
}

// Hash session token before database storage
function hashToken(token) {
  return createHash('sha256')
    .update(token)
    .digest('hex');
}

// Basic login rate limiting for local development
function limitLogin(req, res, next) {
  const now = Date.now();

  for (const [key, value] of loginAttempts) {
    if (value.expiresAt <= now) {
      loginAttempts.delete(key);
    }
  }

  const key = req.ip || 'local';

  if (
    !loginAttempts.has(key) &&
    loginAttempts.size >= 10000
  ) {
    return res.status(429).json({
      message: 'Too many login requests.'
    });
  }

  const attempt = loginAttempts.get(key) || {
    count: 0,
    expiresAt: now + 15 * 60 * 1000
  };

  if (attempt.count >= 10) {
    return res.status(429).json({
      message: 'Too many attempts. Try again after 15 minutes.'
    });
  }

  attempt.count += 1;
  loginAttempts.set(key, attempt);

  next();
}

// Authenticate independent company session
async function requireCompanySession(req, res, next) {
  const token = String(
    req.headers.authorization || ''
  ).replace(/^Bearer\s+/i, '');

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return res.status(401).json({
      message: 'Company login required.'
    });
  }

  try {
    const result = await pool.query(
      `SELECT
          s.id AS session_id,
          a.id AS account_id,
          a.company_id,
          a.representative_name,
          a.email,
          c.company_name,
          c.service_type

       FROM company_sessions s

       JOIN company_accounts a
         ON a.id = s.account_id

       JOIN companies c
         ON c.id = a.company_id

       WHERE s.token_hash = $1
         AND s.expires_at > NOW()
         AND a.is_active = TRUE
         AND c.is_active = TRUE
         AND c.is_test = TRUE`,
      [hashToken(token)]
    );

    if (!result.rowCount) {
      return res.status(401).json({
        message: 'Company session expired or inactive.'
      });
    }

    req.company = result.rows[0];

    next();

  } catch (error) {
    console.error(
      'Company authentication error:',
      error.message
    );

    return res.status(500).json({
      message: 'Company authentication failed.'
    });
  }
}

// Official creates a company representative account
router.post(
  '/accounts',
  requireAuth,
  requireOfficial,
  async (req, res) => {
    const companyId = String(
      req.body?.companyId || ''
    );

    const representativeName = String(
      req.body?.representativeName || ''
    ).trim();

    const email = String(
      req.body?.email || ''
    ).trim().toLowerCase();

    const password = req.body?.password;

    if (
      !/^[0-9]{1,18}$/.test(companyId) ||
      representativeName.length < 2 ||
      representativeName.length > 150 ||
      email.length > 255 ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ||
      typeof password !== 'string' ||
      password.length < 12 ||
      password.length > 128
    ) {
      return res.status(400).json({
        message:
          'Valid account details and a password of 12–128 characters are required.'
      });
    }

    try {
      const passwordHash = await hashPassword(password);

      const result = await pool.query(
        `INSERT INTO company_accounts (
            company_id,
            representative_name,
            email,
            password_hash,
            created_by
         )
         SELECT
            c.id,
            $2,
            $3,
            $4,
            $5
         FROM companies c
         WHERE c.id = $1
           AND c.is_test = TRUE
           AND c.is_active = TRUE

         ON CONFLICT DO NOTHING

         RETURNING
            id,
            company_id,
            representative_name,
            email,
            is_active,
            created_at`,
        [
          companyId,
          representativeName,
          email,
          passwordHash,
          req.user.id
        ]
      );

      if (!result.rowCount) {
        return res.status(409).json({
          message:
            'Account already exists or company is unavailable.'
        });
      }

      return res.status(201).json({
        message: 'Company account created successfully.',
        account: result.rows[0]
      });

    } catch (error) {
      console.error(
        'Company account creation error:',
        error.message
      );

      return res.status(500).json({
        message: 'Could not create company account.'
      });
    }
  }
);

// Official views registered company accounts
router.get(
  '/accounts',
  requireAuth,
  requireOfficial,
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
            a.id,
            a.company_id,
            a.representative_name,
            a.email,
            a.is_active,
            a.created_at,
            a.last_login_at,
            c.company_name

        FROM company_accounts a

        JOIN companies c
          ON c.id = a.company_id

        ORDER BY a.created_at DESC
        LIMIT 200
      `);

      return res.json({
        accounts: result.rows
      });

    } catch (error) {
      console.error(
        'Company account list error:',
        error.message
      );

      return res.status(500).json({
        message: 'Could not load company accounts.'
      });
    }
  }
);

// Separate company login
router.post('/login', limitLogin, async (req, res) => {
  const email = String(
    req.body?.email || ''
  ).trim().toLowerCase();

  const password = req.body?.password;

  if (
    !email ||
    email.length > 255 ||
    typeof password !== 'string' ||
    password.length > 128
  ) {
    return res.status(400).json({
      message: 'Enter valid login details.'
    });
  }

  let client;

  try {
    const result = await pool.query(
      `SELECT
          a.id,
          a.company_id,
          a.representative_name,
          a.email,
          a.password_hash,
          a.is_active,
          c.is_active AS company_active,
          c.is_test,
          c.company_name,
          c.service_type

       FROM company_accounts a

       JOIN companies c
         ON c.id = a.company_id

       WHERE LOWER(a.email) = $1`,
      [email]
    );

    const account = result.rows[0];

    const validPassword = await verifyPassword(
      password,
      account?.password_hash
    );

    if (
      !account ||
      !validPassword ||
      !account.is_active ||
      !account.company_active ||
      !account.is_test
    ) {
      return res.status(401).json({
        message: 'Invalid company login credentials.'
      });
    }

    const token = randomBytes(32).toString('hex');

    client = await pool.connect();

    await client.query('BEGIN');

    await client.query(
      `DELETE FROM company_sessions
       WHERE expires_at <= NOW()`
    );

    await client.query(
      `INSERT INTO company_sessions (
          account_id,
          token_hash,
          expires_at
       )
       VALUES ($1, $2, NOW() + INTERVAL '8 hours')`,
      [account.id, hashToken(token)]
    );

    await client.query(
      `UPDATE company_accounts
       SET last_login_at = NOW()
       WHERE id = $1`,
      [account.id]
    );

    await client.query('COMMIT');

    loginAttempts.delete(req.ip || 'local');

    return res.json({
      message: 'Company login successful.',
      token,

      company: {
        account_id: account.id,
        company_id: account.company_id,
        company_name: account.company_name,
        representative_name: account.representative_name,
        email: account.email,
        service_type: account.service_type
      }
    });

  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }

    console.error('Company login error:', error.message);

    return res.status(500).json({
      message: 'Company login failed.'
    });

  } finally {
    if (client) client.release();
  }
});

// Verify current company profile
router.get(
  '/me',
  requireCompanySession,
  (req, res) => {
    return res.json({
      company: req.company
    });
  }
);

// View only complaints assigned to this company
router.get(
  '/assignments',
  requireCompanySession,
  async (req, res) => {
    const page = Number(req.query.page || 1);

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 1000000
    ) {
      return res.status(400).json({
        message: 'Invalid page number.'
      });
    }

    try {
      const result = await pool.query(
        `SELECT
            a.id,
            c.reference_id,
            c.issue_type,
            c.service_type,
            c.status AS complaint_status,
            a.assignment_status,
            a.assigned_at,
            a.response_due_at,
            a.responded_at,

            (
              a.response_due_at < NOW()
              AND a.assignment_status = 'Assigned'
            ) AS is_overdue

         FROM complaint_assignments a

         JOIN complaints c
           ON c.id = a.complaint_id

         WHERE a.company_id = $1

         ORDER BY a.assigned_at DESC, a.id DESC

         LIMIT 51 OFFSET $2`,
        [
          req.company.company_id,
          (page - 1) * 50
        ]
      );

      return res.json({
        assignments: result.rows.slice(0, 50),
        hasMore: result.rows.length > 50
      });

    } catch (error) {
      console.error(
        'Company assignments error:',
        error.message
      );

      return res.status(500).json({
        message: 'Could not load assigned complaints.'
      });
    }
  }
);

// Company logout and session revocation
router.post(
  '/logout',
  requireCompanySession,
  async (req, res) => {
    try {
      await pool.query(
        `DELETE FROM company_sessions
         WHERE id = $1`,
        [req.company.session_id]
      );

      return res.json({
        message: 'Company logout successful.'
      });

    } catch (error) {
      return res.status(500).json({
        message: 'Could not close company session.'
      });
    }
  }
);
router.use(
  require('./companyResponses')(requireCompanySession)
);

module.exports = router;
