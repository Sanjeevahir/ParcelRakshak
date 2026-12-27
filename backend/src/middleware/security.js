const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

function createLimiter(windowMs, limit, message) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: (req) => req.method === 'OPTIONS',
    message: {
      success: false,
      message
    }
  });
}

// General API protection
const apiLimiter = createLimiter(
  15 * 60 * 1000,
  600,
  'Too many API requests. Please try again later.'
);

// User and official login protection
const loginLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  'Too many login attempts. Please try again after 15 minutes.'
);

// OTP request protection
const otpRequestLimiter = createLimiter(
  15 * 60 * 1000,
  5,
  'Too many OTP requests. Please try again later.'
);

// OTP verification and password reset protection
const otpVerifyLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  'Too many verification attempts. Please try again later.'
);

// Registration protection
const registerLimiter = createLimiter(
  60 * 60 * 1000,
  10,
  'Too many registration requests. Please try again later.'
);

// Evidence package download protection
const downloadLimiter = createLimiter(
  5 * 60 * 1000,
  10,
  'Too many download requests. Please try again later.'
);

// Security headers for the local API
const securityHeaders = helmet({
  crossOriginResourcePolicy: {
    policy: 'same-site'
  },
  strictTransportSecurity: false,
  contentSecurityPolicy: {
    directives: {
      'upgrade-insecure-requests': null
    }
  }
});

// Prevent API responses from being cached
function preventCache(req, res, next) {
  res.setHeader('Cache-Control', 'no-store');
  next();
}

// Configure application security
function applySecurity(app) {
  app.disable('x-powered-by');

  app.use(
    '/api',
    securityHeaders,
    preventCache,
    apiLimiter
  );

  app.post(
    '/api/auth/login',
    loginLimiter
  );

  app.post(
    '/api/auth/register',
    registerLimiter
  );

  app.post(
    [
      '/api/auth/forgot-user-id',
      '/api/auth/forgot-password/request'
    ],
    otpRequestLimiter
  );

  app.post(
    [
      '/api/auth/forgot-user-id/verify',
      '/api/auth/forgot-password/reset'
    ],
    otpVerifyLimiter
  );

  app.post(
    '/api/complaints/reports/case/:referenceId/package',
    downloadLimiter
  );

  console.log(
    'ParcelRakshak security middleware enabled.'
  );
}

module.exports = {
  applySecurity
};