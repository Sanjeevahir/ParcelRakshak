const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createHash } = require('crypto');

// Never connect to the real database during tests
jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  connect: jest.fn(),
  end: jest.fn()
}));

const pool = require('../src/config/db');

// Test-only JWT secret
const TEST_SECRET =
  'parcelrakshak-test-only-secret-not-for-production';

const originalSecret = process.env.JWT_SECRET;

process.env.JWT_SECRET = TEST_SECRET;

const {
  requireAuth,
  optionalAuth,
  requireOfficial
} = require('../src/middleware/auth');

const {
  applySecurity
} = require('../src/middleware/security');

const complaints = require('../src/routes/complaints');
const companies = require('../src/routes/companies');
const companyPortal = require('../src/routes/companyPortal');

function generateToken(
  role = 'user',
  id = '2',
  options = { expiresIn: '1h' }
) {
  return jwt.sign(
    { id, role },
    TEST_SECRET,
    options
  );
}

function mockAccount(role = 'user', id = '2') {
  pool.query.mockResolvedValueOnce({
    rowCount: 1,
    rows: [{ id, role }]
  });
}

// Create isolated Express test application
const app = express();

app.use(express.json());

app.get(
  '/test/protected',
  requireAuth,
  (req, res) => {
    res.json({
      success: true,
      role: req.user.role
    });
  }
);

app.get(
  '/test/optional',
  optionalAuth,
  (req, res) => {
    res.json({
      authenticated: Boolean(req.user)
    });
  }
);

app.get(
  '/test/official',
  requireAuth,
  requireOfficial,
  (req, res) => {
    res.json({ success: true });
  }
);

// Mount existing complaint and company routers
app.use(
  '/api/complaints/companies',
  companies
);

app.use(
  '/api/complaints/company-portal',
  companyPortal
);

app.use(
  '/api/complaints',
  complaints
);

// Separate application for security middleware tests
const securityApp = express();

applySecurity(securityApp);

securityApp.get('/api/test-health', (req, res) => {
  res.json({ success: true });
});

// Dummy endpoint: no database or actual login
securityApp.post('/api/auth/login', (req, res) => {
  res.json({ success: true });
});

beforeEach(() => {
  pool.query.mockReset();
  pool.connect.mockReset();

  pool.query.mockRejectedValue(
    new Error('Unexpected test database query')
  );

  pool.connect.mockRejectedValue(
    new Error('Real database connections are disabled')
  );
});

afterAll(() => {
  if (originalSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalSecret;
  }
});

// ========================================
// Authentication Testing
// ========================================

describe('Authentication Security', () => {

  test('Reject request without token', async () => {
    await request(app)
      .get('/test/protected')
      .expect(401);

    expect(pool.query).not.toHaveBeenCalled();
  });

  test('Reject invalid token', async () => {
    await request(app)
      .get('/test/protected')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  test('Reject expired JWT token', async () => {
    const token = generateToken(
      'user',
      '2',
      { expiresIn: -60 }
    );

    await request(app)
      .get('/test/protected')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  test('Reject token without expiration', async () => {
    const token = generateToken('user', '2', {});

    await request(app)
      .get('/test/protected')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  test('Reject incorrectly signed token', async () => {
    const token = jwt.sign(
      { id: '2', role: 'user' },
      'incorrect-test-key',
      { expiresIn: '1h' }
    );

    await request(app)
      .get('/test/protected')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  test('Reject unexpected JWT algorithm', async () => {
    const token = generateToken(
      'user',
      '2',
      {
        expiresIn: '1h',
        algorithm: 'HS384'
      }
    );

    await request(app)
      .get('/test/protected')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  test('Accept valid registered user token', async () => {
    mockAccount();

    await request(app)
      .get('/test/protected')
      .set(
        'Authorization',
        `Bearer ${generateToken()}`
      )
      .expect(200)
      .expect({
        success: true,
        role: 'user'
      });
  });

  test('Reject deleted user account', async () => {
    pool.query.mockResolvedValueOnce({
      rowCount: 0,
      rows: []
    });

    await request(app)
      .get('/test/protected')
      .set(
        'Authorization',
        `Bearer ${generateToken()}`
      )
      .expect(401);
  });

  test('Reject outdated role permissions', async () => {
    mockAccount('user');

    await request(app)
      .get('/test/protected')
      .set(
        'Authorization',
        `Bearer ${generateToken('official')}`
      )
      .expect(401);
  });

  test('Allow guest request without token', async () => {
    await request(app)
      .get('/test/optional')
      .expect(200)
      .expect({ authenticated: false });
  });

  test('Reject invalid token on optional route', async () => {
    await request(app)
      .get('/test/optional')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

});

// ========================================
// Role-Based Authorization Testing
// ========================================

describe('Role-Based Authorization', () => {

  test('Block normal user from official route', async () => {
    mockAccount();

    await request(app)
      .get('/test/official')
      .set(
        'Authorization',
        `Bearer ${generateToken()}`
      )
      .expect(403);
  });

  test('Allow authorized official account', async () => {
    mockAccount('official', '1');

    await request(app)
      .get('/test/official')
      .set(
        'Authorization',
        `Bearer ${generateToken('official', '1')}`
      )
      .expect(200);
  });

  test('Reject unknown account role', async () => {
    await request(app)
      .get('/test/protected')
      .set(
        'Authorization',
        `Bearer ${generateToken('unknown')}`
      )
      .expect(401);
  });

});

// ========================================
// Complaint Management Testing
// ========================================

describe('Complaint Management', () => {

  test('Reject unauthorized complaint listing', async () => {
    await request(app)
      .get('/api/complaints')
      .expect(401);
  });

  test('Reject invalid complaint category', async () => {
    await request(app)
      .post('/api/complaints')
      .send({
        serviceType: 'invalid-service'
      })
      .expect(400);

    expect(pool.query).not.toHaveBeenCalled();
  });

  test('Reject missing complaint details', async () => {
    await request(app)
      .post('/api/complaints')
      .send({
        serviceType: 'courier'
      })
      .expect(400);
  });

  test('Reject invalid complaint reference', async () => {
    await request(app)
      .get('/api/complaints/INVALID')
      .expect(400);
  });

  test('Load complaints using authenticated user ID', async () => {
    mockAccount('user', '2');

    pool.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: '999',
          reference_id: 'PR-TEST-ABC123',
          status: 'Registered'
        }
      ]
    });

    const response = await request(app)
      .get('/api/complaints')
      .set(
        'Authorization',
        `Bearer ${generateToken()}`
      )
      .expect(200);

    expect(response.body.complaints).toHaveLength(1);

    expect(pool.query).toHaveBeenLastCalledWith(
      expect.stringMatching(
        /WHERE\s+user_id\s*=\s*\$1/i
      ),
      ['2']
    );
  });

});

// ========================================
// Company Management Testing
// ========================================

describe('Company Management Security', () => {

  test('Reject unauthenticated company directory access', async () => {
    await request(app)
      .get('/api/complaints/companies/directory')
      .expect(401);
  });

  test('Reject normal user access to company management', async () => {
    mockAccount();

    await request(app)
      .get('/api/complaints/companies/directory')
      .set(
        'Authorization',
        `Bearer ${generateToken()}`
      )
      .expect(403);
  });

  test('Allow official access to company directory', async () => {
    mockAccount('official', '1');

    pool.query.mockResolvedValueOnce({
      rowCount: 0,
      rows: []
    });

    await request(app)
      .get('/api/complaints/companies/directory')
      .set(
        'Authorization',
        `Bearer ${generateToken('official', '1')}`
      )
      .expect(200);
  });

  test('Reject company dashboard without session', async () => {
    await request(app)
      .get('/api/complaints/company-portal/assignments')
      .expect(401);
  });

  test('Reject user JWT as company session', async () => {
    await request(app)
      .get('/api/complaints/company-portal/assignments')
      .set(
        'Authorization',
        `Bearer ${generateToken()}`
      )
      .expect(401);
  });

  test('Restrict assignments to authenticated company', async () => {
    const companyToken = 'a'.repeat(64);

    pool.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          session_id: '1',
          account_id: '2',
          company_id: '4'
        }
      ]
    });

    pool.query.mockResolvedValueOnce({
      rowCount: 0,
      rows: []
    });

    await request(app)
      .get('/api/complaints/company-portal/assignments')
      .set(
        'Authorization',
        `Bearer ${companyToken}`
      )
      .expect(200);

    const expectedHash = createHash('sha256')
      .update(companyToken)
      .digest('hex');

    expect(pool.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('company_sessions'),
      [expectedHash]
    );

    expect(pool.query).toHaveBeenLastCalledWith(
      expect.stringMatching(
        /WHERE\s+a\.company_id\s*=\s*\$1/i
      ),
      ['4', 0]
    );
  });

});

// ========================================
// Backend Security Middleware Testing
// ========================================

describe('Backend API Security', () => {

  test('Verify security response headers', async () => {
    const response = await request(securityApp)
      .get('/api/test-health')
      .expect(200);

    expect(
      response.headers['x-powered-by']
    ).toBeUndefined();

    expect(
      response.headers['x-content-type-options']
    ).toBe('nosniff');

    expect(
      response.headers['cache-control']
    ).toContain('no-store');
  });

  test('Block login requests after rate limit', async () => {
    for (let i = 0; i < 10; i++) {
      await request(securityApp)
        .post('/api/auth/login')
        .expect(200);
    }

    await request(securityApp)
      .post('/api/auth/login')
      .expect(429);
  });

});