const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const allowedRoles = new Set([
  'user',
  'official'
]);

// Validate PostgreSQL BIGINT account ID
function isValidUserId(id) {
  if (
    typeof id !== 'string' &&
    typeof id !== 'number'
  ) {
    return false;
  }

  if (
    typeof id === 'number' &&
    !Number.isSafeInteger(id)
  ) {
    return false;
  }

  const value = String(id);

  if (!/^[1-9][0-9]{0,18}$/.test(value)) {
    return false;
  }

  return BigInt(value) <= 9223372036854775807n;
}

// Extract Bearer token
function getBearerToken(header) {
  if (
    typeof header !== 'string' ||
    header.length > 8192
  ) {
    return null;
  }

  const match = header.match(
    /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i
  );

  return match ? match[1] : null;
}

// Standard unauthorized response
function unauthorized(res, message) {
  return res.status(401).json({
    success: false,
    message
  });
}

// Central authentication middleware
async function authenticate(
  req,
  res,
  next,
  required
) {
  req.user = undefined;

  const header = req.headers.authorization;

  // Allow guest access only when no token is supplied
  if (header === undefined) {
    if (!required) {
      return next();
    }

    return unauthorized(
      res,
      'Please log in to continue.'
    );
  }

  const token = getBearerToken(header);

  if (!token) {
    return unauthorized(
      res,
      'Invalid authorization token.'
    );
  }

  const secret = process.env.JWT_SECRET;

  if (!secret || !secret.trim()) {
    console.error(
      'JWT authentication configuration is missing.'
    );

    return res.status(503).json({
      success: false,
      message: 'Authentication service unavailable.'
    });
  }

  let decoded;

  // Verify signature and expiration
  try {
    decoded = jwt.verify(token, secret, {
      algorithms: ['HS256']
    });
  } catch (error) {
    return unauthorized(
      res,
      error.name === 'TokenExpiredError'
        ? 'Your session has expired. Please log in again.'
        : 'Invalid session. Please log in again.'
    );
  }

  // Validate required token claims
  if (
    !decoded ||
    typeof decoded !== 'object' ||
    !isValidUserId(decoded.id) ||
    !allowedRoles.has(decoded.role) ||
    !Number.isFinite(decoded.exp)
  ) {
    return unauthorized(
      res,
      'Invalid session details.'
    );
  }

  let account;

  // Verify current account and role from database
  try {
    const result = await pool.query(
      `SELECT id, role
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [String(decoded.id)]
    );

    account = result.rows[0];

  } catch (error) {
    console.error(
      'Authentication database verification failed.'
    );

    return res.status(503).json({
      success: false,
      message: 'Authentication service unavailable.'
    });
  }

  // Reject deleted or invalid accounts
  if (
    !account ||
    !allowedRoles.has(account.role)
  ) {
    return unauthorized(
      res,
      'Account is no longer available.'
    );
  }

  // Reject outdated role permissions
  if (decoded.role !== account.role) {
    return unauthorized(
      res,
      'Account permissions have changed. Please log in again.'
    );
  }

  // Preserve existing authenticated user data
  req.user = {
    ...decoded,
    role: account.role
  };

  return next();
}

// Authentication required
function requireAuth(req, res, next) {
  return authenticate(
    req,
    res,
    next,
    true
  );
}

// Optional authentication for guest complaints
function optionalAuth(req, res, next) {
  return authenticate(
    req,
    res,
    next,
    false
  );
}

// Official/admin authorization
function requireOfficial(req, res, next) {
  if (!req.user) {
    return unauthorized(
      res,
      'Please log in to continue.'
    );
  }

  if (req.user.role !== 'official') {
    return res.status(403).json({
      success: false,
      message: 'Official access only.'
    });
  }

  return next();
}

// Registered consumer authorization
function requireUser(req, res, next) {
  if (!req.user) {
    return unauthorized(
      res,
      'Please log in to continue.'
    );
  }

  if (req.user.role !== 'user') {
    return res.status(403).json({
      success: false,
      message: 'Registered user access only.'
    });
  }

  return next();
}

module.exports = {
  requireAuth,
  optionalAuth,
  requireOfficial,
  requireUser
};