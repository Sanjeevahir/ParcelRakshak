
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { randomInt, randomBytes, createHash } = require('crypto');
const nodemailer = require('nodemailer');
const pool = require('../config/db');

const router = express.Router();

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const makeToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured.');
  }

  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: '12h' }
  );
};

const publicUser = (user) => ({
  id: user.id,
  userId: user.user_id,
  name: user.full_name,
  email: user.email,
  mobile: user.mobile,
  role: user.role
});

const isValidPassword = (password) => {
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    password.length <= 72
  );
};

const isSmtpConfigured = () => {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  );
};

const sendOtpEmail = async (email, otp, purpose) => {
  if (!isSmtpConfigured()) {
    const error = new Error('SMTP_NOT_CONFIGURED');
    error.code = 'SMTP_NOT_CONFIGURED';
    throw error;
  }

  const port = Number(process.env.SMTP_PORT || 587);

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  const subjects = {
    recovery: 'ParcelRakshak User ID Recovery OTP',
    reset: 'ParcelRakshak Password Reset OTP'
  };

  const descriptions = {
    recovery: 'User ID recovery',
    reset: 'password reset'
  };

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: subjects[purpose],
    text:
      `Your ParcelRakshak ${descriptions[purpose]} OTP is ${otp}.\n\n` +
      'This OTP expires in 10 minutes. Do not share it with anyone.'
  });
};

const saveAndSendOtp = async (userId, email, purpose) => {
  const otp = String(randomInt(100000, 1000000));
  const otpHash = createHash('sha256').update(otp).digest('hex');

  const result = await pool.query(
    `INSERT INTO password_reset_otps
      (user_id, otp_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '10 minutes')
     RETURNING id`,
    [userId, otpHash]
  );

  try {
    await sendOtpEmail(email, otp, purpose);
  } catch (error) {
    await pool.query(
      'UPDATE password_reset_otps SET used_at = NOW() WHERE id = $1',
      [result.rows[0].id]
    );

    throw error;
  }
};

// REGISTER
router.post('/register', async (req, res) => {
  const { fullName, email, mobile, password } = req.body || {};

  const name = String(fullName || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const phone = String(mobile || '').trim();

  if (name.length < 2 || name.length > 100) {
    return res.status(400).json({
      message: 'Please enter your full name (2-100 characters).'
    });
  }

  if (!emailPattern.test(normalizedEmail)) {
    return res.status(400).json({
      message: 'Please enter a valid email address.'
    });
  }

  if (!/^\+?[0-9\s-]{10,16}$/.test(phone)) {
    return res.status(400).json({
      message: 'Please enter a valid mobile number.'
    });
  }

  if (!isValidPassword(password)) {
    return res.status(400).json({
      message: 'Password must contain 8-72 characters.'
    });
  }

  try {
    const exists = await pool.query(
      'SELECT id FROM users WHERE email = $1 OR mobile = $2',
      [normalizedEmail, phone]
    );

    if (exists.rowCount) {
      return res.status(409).json({
        message: 'This email or mobile number is already registered.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const userId = `PRU-${randomBytes(4).toString('hex').toUpperCase()}`;

    const result = await pool.query(
      `INSERT INTO users
        (user_id, full_name, email, mobile, password_hash, role)
       VALUES ($1, $2, $3, $4, $5, 'user')
       RETURNING id, user_id, full_name, email, mobile, role`,
      [userId, name, normalizedEmail, phone, passwordHash]
    );

    const user = result.rows[0];

    return res.status(201).json({
      message: 'Account created successfully.',
      token: makeToken(user),
      user: publicUser(user)
    });

  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'Email or mobile number is already registered.'
      });
    }

    console.error('Registration error:', error.message);

    return res.status(500).json({
      message: 'Could not create account. Please try again.'
    });
  }
});

// LOGIN
router.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password;
  const requestedRole =
    req.body?.loginType === 'official' ? 'official' : 'user';

  if (!emailPattern.test(email) || typeof password !== 'string') {
    return res.status(400).json({
      message: 'Enter your registered email and password.'
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, user_id, full_name, email, mobile,
              password_hash, role, is_active
       FROM users
       WHERE email = $1`,
      [email]
    );

    const user = result.rows[0];

    if (
      !user ||
      !user.is_active ||
      user.role !== requestedRole ||
      !(await bcrypt.compare(password, user.password_hash))
    ) {
      return res.status(401).json({
        message: 'Email or password is incorrect, or this account cannot use that login.'
      });
    }

    await pool.query(
      'UPDATE users SET last_login_at = NOW() WHERE id = $1',
      [user.id]
    );

    return res.json({
      message: 'Login successful.',
      token: makeToken(user),
      user: publicUser(user)
    });

  } catch (error) {
    console.error('Login error:', error.message);

    return res.status(500).json({
      message: 'Could not log in. Please try again.'
    });
  }
});

// FORGOT USER ID - REQUEST OTP
router.post('/forgot-user-id', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();

  if (!emailPattern.test(email)) {
    return res.status(400).json({
      message: 'Enter your registered email address.'
    });
  }

  if (!isSmtpConfigured()) {
    return res.status(503).json({
      message: 'Email service is not configured. Please contact the administrator.'
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, email FROM users
       WHERE email = $1 AND role = $2 AND is_active = true`,
      [email, 'user']
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: 'No active user account was found for this email.'
      });
    }

    await saveAndSendOtp(
      result.rows[0].id,
      email,
      'recovery'
    );

    return res.json({
      message: 'OTP sent to your registered email. It expires in 10 minutes.'
    });

  } catch (error) {
    console.error('User ID recovery error:', error.message);

    return res.status(500).json({
      message: 'Could not send OTP. Please check the email service configuration.'
    });
  }
});

// FORGOT USER ID - VERIFY OTP
router.post('/forgot-user-id/verify', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const otp = String(req.body?.otp || '').trim();

  if (!emailPattern.test(email) || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({
      message: 'Enter a valid email and 6-digit OTP.'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const user = await client.query(
      `SELECT id, user_id FROM users
       WHERE email = $1 AND role = $2 AND is_active = true`,
      [email, 'user']
    );

    if (!user.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: 'Invalid or expired OTP.'
      });
    }

    const otpHash = createHash('sha256').update(otp).digest('hex');

    const valid = await client.query(
      `SELECT id FROM password_reset_otps
       WHERE user_id = $1
         AND otp_hash = $2
         AND used_at IS NULL
         AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [user.rows[0].id, otpHash]
    );

    if (!valid.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: 'Invalid or expired OTP.'
      });
    }

    await client.query(
      'UPDATE password_reset_otps SET used_at = NOW() WHERE id = $1',
      [valid.rows[0].id]
    );

    await client.query('COMMIT');

    return res.json({
      message: `Your User ID is ${user.rows[0].user_id}. Keep it private.`
    });

  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('User ID verification error:', error.message);

    return res.status(500).json({
      message: 'Could not verify OTP.'
    });

  } finally {
    client.release();
  }
});

// FORGOT PASSWORD - REQUEST OTP
router.post('/forgot-password/request', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();

  if (!emailPattern.test(email)) {
    return res.status(400).json({
      message: 'Enter your registered email address.'
    });
  }

  if (!isSmtpConfigured()) {
    return res.status(503).json({
      message: 'Email service is not configured. Please contact the administrator.'
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, email FROM users
       WHERE email = $1 AND is_active = true`,
      [email]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: 'No active account was found for this email.'
      });
    }

    await saveAndSendOtp(
      result.rows[0].id,
      email,
      'reset'
    );

    return res.json({
      message: 'OTP sent to your registered email. It expires in 10 minutes.'
    });

  } catch (error) {
    console.error('Password reset request error:', error.message);

    return res.status(500).json({
      message: 'Could not send OTP. Please check the email service configuration.'
    });
  }
});

// FORGOT PASSWORD - RESET
router.post('/forgot-password/reset', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const otp = String(req.body?.otp || '').trim();
  const password = req.body?.newPassword;

  if (!emailPattern.test(email) || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({
      message: 'Enter a valid email and 6-digit OTP.'
    });
  }

  if (!isValidPassword(password)) {
    return res.status(400).json({
      message: 'New password must contain 8-72 characters.'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const user = await client.query(
      `SELECT id FROM users
       WHERE email = $1 AND is_active = true
       FOR UPDATE`,
      [email]
    );

    if (!user.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: 'Invalid or expired OTP.'
      });
    }

    const otpHash = createHash('sha256').update(otp).digest('hex');

    const valid = await client.query(
      `SELECT id FROM password_reset_otps
       WHERE user_id = $1
         AND otp_hash = $2
         AND used_at IS NULL
         AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [user.rows[0].id, otpHash]
    );

    if (!valid.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: 'Invalid or expired OTP.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await client.query(
      `UPDATE users
       SET password_hash = $1, updated_at = NOW()
       WHERE id = $2`,
      [passwordHash, user.rows[0].id]
    );

    await client.query(
      `UPDATE password_reset_otps
       SET used_at = NOW()
       WHERE user_id = $1 AND used_at IS NULL`,
      [user.rows[0].id]
    );

    await client.query('COMMIT');

    return res.json({
      message: 'Password reset successfully. Please log in with your new password.'
    });

  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Password reset error:', error.message);

    return res.status(500).json({
      message: 'Could not reset password. Please try again.'
    });

  } finally {
    client.release();
  }
});

module.exports = router;
