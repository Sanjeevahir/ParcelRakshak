import { useEffect, useState } from 'react';
import { CompanyResponsePanel } from './CompanyResponses';
const API = '/api/complaints/company-portal';
const TOKEN_KEY = 'prCompanyToken';

async function request(path, options = {}, token = '') {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || 'Request failed.');
    error.status = response.status;
    throw error;
  }

  return data;
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString('en-IN') : '—';
}

// ADMIN COMPANY ACCOUNT MANAGEMENT

export function CompanyAccountManager({ companies = [] }) {
  const [accounts, setAccounts] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    companyId: '',
    representativeName: '',
    email: '',
    password: ''
  });

  const officialToken = () =>
    localStorage.getItem('prToken') || '';

  function update(field, value) {
    setForm(current => ({
      ...current,
      [field]: value
    }));
  }

  async function loadAccounts() {
    try {
      setError('');

      const data = await request(
        '/accounts',
        {},
        officialToken()
      );

      setAccounts(data.accounts || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAccounts();
  }, []);

  async function createAccount(event) {
    event.preventDefault();

    setBusy(true);
    setMessage('');
    setError('');

    try {
      const data = await request(
        '/accounts',
        {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            companyId: Number(form.companyId)
          })
        },
        officialToken()
      );

      setMessage(
        data.message || 'Company account created successfully.'
      );

      setForm({
        companyId: '',
        representativeName: '',
        email: '',
        password: ''
      });

      await loadAccounts();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="complaint-form"
      style={{ marginTop: '30px' }}
    >
      <h3>Create Company Representative Account</h3>

      <p>
        Create authorized representative accounts
        for test companies.
      </p>

      <form onSubmit={createAccount}>
        <div className="form-grid">

          <label>
            Select Company

            <select
              required
              value={form.companyId}
              onChange={e =>
                update('companyId', e.target.value)
              }
            >
              <option value="">Select company</option>

              {companies
                .filter(company => company.is_active && company.is_test)
                .map(company => (
                  <option
                    key={company.id}
                    value={company.id}
                  >
                    {company.company_name}
                  </option>
                ))}
            </select>
          </label>

          <label>
            Representative Name

            <input
              required
              minLength={2}
              maxLength={150}
              value={form.representativeName}
              onChange={e =>
                update('representativeName', e.target.value)
              }
              placeholder="Enter representative name"
            />
          </label>

          <label>
            Company Login Email

            <input
              type="email"
              required
              value={form.email}
              onChange={e =>
                update('email', e.target.value)
              }
              placeholder="Enter login email"
            />
          </label>

          <label>
            Password

            <input
              type="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              value={form.password}
              onChange={e =>
                update('password', e.target.value)
              }
              placeholder="Minimum 12 characters"
            />
          </label>

        </div>

        <div className="form-bottom">
          <button
            className="button button-primary"
            disabled={busy}
          >
            {busy ? 'Creating...' : 'Create Company Account'}
          </button>
        </div>

      </form>

      {message && (
        <div className="alert success-alert">
          {message}
        </div>
      )}

      {error && (
        <div className="alert error-alert">
          {error}
        </div>
      )}

      <div
        className="section-heading"
        style={{ marginTop: '30px' }}
      >
        <h3>Registered Company Accounts</h3>

        <button
          type="button"
          className="button button-muted"
          onClick={loadAccounts}
        >
          Refresh
        </button>
      </div>

      {accounts.length === 0 ? (
        <div className="empty-state">
          No company accounts registered.
        </div>
      ) : (
        <div className="complaint-list">

          {accounts.map(item => (
            <article
              className="complaint-row"
              key={item.id}
            >
              <div>
                <strong>
                  {item.representative_name}
                </strong>

                <p>{item.company_name}</p>
                <p>{item.email}</p>

                <p>
                  Last login: {formatDate(item.last_login_at)}
                </p>
              </div>

              <span className="status-pill">
                {item.is_active ? 'Active' : 'Inactive'}
              </span>

            </article>
          ))}

        </div>
      )}

    </div>
  );
}

// SEPARATE COMPANY PORTAL

export default function CompanyPortal() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem(TOKEN_KEY) || ''
  );

  const [company, setCompany] = useState(null);
  const [assignments, setAssignments] = useState([]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState('');

  function clearSession() {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken('');
    setCompany(null);
    setAssignments([]);
    setPage(1);
    setHasMore(false);
    setPassword('');
  }

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function restoreSession() {
      setLoading(true);

      try {
        const data = await request('/me', {}, token);

        if (!cancelled) {
          setCompany(data.company);
        }
      } catch (err) {
        if (!cancelled) {
          clearSession();
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function loadAssignments(
    selectedPage = page,
    activeToken = token
  ) {
    setBusy(true);
    setError('');

    try {
      const data = await request(
        `/assignments?page=${selectedPage}`,
        {},
        activeToken
      );

      setAssignments(data.assignments || []);
      setHasMore(Boolean(data.hasMore));
      setPage(selectedPage);

    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearSession();
      }

      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (token && company) {
      loadAssignments(1, token);
    }
  }, [token, company]);

  async function login(event) {
    event.preventDefault();

    setBusy(true);
    setError('');

    try {
      const data = await request('/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password
        })
      });

      sessionStorage.setItem(
        TOKEN_KEY,
        data.token
      );

      setPassword('');
      setToken(data.token);

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setError('');

    try {
      await request(
        '/logout',
        { method: 'POST' },
        token
      );
    } catch {
      setError(
        'Local session cleared. Server logout could not be confirmed.'
      );
    } finally {
      clearSession();
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="content-section">
        <p>Checking company session...</p>
      </div>
    );
  }

  // COMPANY LOGIN PAGE

  if (!company) {
    return (
      <div className="app-shell">

        <header className="topbar">
          <a className="brand" href="/">
            <span className="brand-mark">✓</span>
            <span>Parcel<span>Rakshak</span></span>
          </a>

          <a className="language-button" href="/">
            Back to Home
          </a>
        </header>

        <main
          style={{
            padding: '70px 20px',
            minHeight: '75vh',
            background: '#f5f8fb'
          }}
        >
          <form
            className="auth-card"
            style={{
              margin: 'auto',
              width: '100%',
              maxWidth: '470px'
            }}
            onSubmit={login}
          >

            <p className="eyebrow">
              PARCELRAKSHAK COMPANY PORTAL
            </p>

            <h2>Company Login</h2>

            <p>
              Login using your authorized test
              company representative account.
            </p>

            <label>
              Registered Email

              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </label>

            <label>
              Password

              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </label>

            <button
              className="button button-primary"
              disabled={busy}
            >
              {busy ? 'Signing in...' : 'Company Login'}
            </button>

            {error && (
              <div className="alert error-alert">
                {error}
              </div>
            )}

            <small style={{ color: '#6b7d8c' }}>
              Test environment only. Not an official
              company or government portal.
            </small>

          </form>
        </main>

      </div>
    );
  }

  // COMPANY DASHBOARD

  const pending = assignments.filter(
    item => item.assignment_status === 'Assigned'
  ).length;

  const responded = assignments.filter(
    item => item.assignment_status === 'Responded'
  ).length;

  const overdue = assignments.filter(
    item =>
      item.assignment_status === 'Assigned' &&
      item.is_overdue
  ).length;

  return (
    <div className="app-shell">

      <header className="topbar">

        <a className="brand" href="#company-dashboard">
          <span className="brand-mark">✓</span>
          <span>Parcel<span>Rakshak</span></span>
        </a>

        <nav className="main-navigation">

          <a href="#company-dashboard">
            Dashboard
          </a>

          <a href="#assigned-complaints">
            Assigned Complaints
          </a>

        </nav>

        <button
          className="language-button"
          onClick={logout}
          disabled={busy}
        >
          Logout
        </button>

      </header>

      <main>

        <section
          className="content-section"
          id="company-dashboard"
        >

          <div className="about-hero">

            <p className="eyebrow">
              PARCELRAKSHAK TEST COMPANY PORTAL
            </p>

            <h2>Company Dashboard</h2>

            <p>
              Welcome, {company.representative_name}
            </p>

            <p>
              Company: {company.company_name}
            </p>

          </div>

          <div
            className="about-content-grid"
            style={{
              gridTemplateColumns:
                'repeat(auto-fit, minmax(190px, 1fr))'
            }}
          >

            <article className="feature-card">
              <h3>Assigned on This Page</h3>
              <h2>{assignments.length}</h2>
            </article>

            <article className="feature-card">
              <h3>Awaiting Response</h3>
              <h2 style={{ color: '#a66a13' }}>
                {pending}
              </h2>
            </article>

            <article className="feature-card">
              <h3>Responded</h3>
              <h2 style={{ color: '#128765' }}>
                {responded}
              </h2>
            </article>

            <article className="feature-card">
              <h3>Overdue</h3>
              <h2 style={{ color: '#c62828' }}>
                {overdue}
              </h2>
            </article>

          </div>

          <small>
            Statistics are for the current page only.
          </small>

        </section>

        <section
          className="content-section complaints-section"
          id="assigned-complaints"
        >

          <div className="section-heading">

            <div>
              <p className="eyebrow">
                COMPLAINT MANAGEMENT
              </p>

              <h2>Assigned Complaints</h2>

              <p>
                View complaints assigned to your test company.
              </p>
            </div>

            <button
              className="button button-muted"
              onClick={() => loadAssignments(page)}
              disabled={busy}
            >
              Refresh
            </button>

          </div>

          {error && (
            <div className="alert error-alert">
              {error}
            </div>
          )}

          {busy ? (
            <div className="empty-state">
              Loading complaints...
            </div>
          ) : assignments.length === 0 ? (
            <div className="empty-state">
              No assigned complaints found.
            </div>
          ) : (
            assignments.map(item => (
              <article
                className="complaint-form"
                key={item.id}
                style={{ marginBottom: '20px' }}
              >

                <div className="section-heading">
                  <h3>{item.reference_id}</h3>

                  <span className="status-pill">
                    {item.assignment_status}
                  </span>
                </div>

                <p>
                  <b>Issue:</b> {item.issue_type}
                </p>

                <p>
                  <b>Service:</b> {item.service_type}
                </p>

                <p>
                  <b>Complaint Status:</b>{' '}
                  {item.complaint_status}
                </p>

                <p>
                  <b>Assigned At:</b>{' '}
                  {formatDate(item.assigned_at)}
                </p>

                <p>
                  <b>Response Deadline:</b>{' '}
                  {formatDate(item.response_due_at)}
                </p>

                <p>
                  <b>Responded At:</b>{' '}
                  {formatDate(item.responded_at)}
                </p>

                {item.assignment_status === 'Assigned' && (
                  <strong
                    style={{
                      color: item.is_overdue
                        ? '#c62828'
                        : '#128765'
                    }}
                  >
                    {item.is_overdue
                      ? 'Response Deadline Overdue'
                      : 'Awaiting Response'}
                  </strong>
                )}
                <CompanyResponsePanel
                 assignment={item}
                  token={token}
                />
              </article>
            ))
          )}

          <div className="form-bottom">

            <button
              className="button button-muted"
              disabled={page <= 1 || busy}
              onClick={() => loadAssignments(page - 1)}
            >
              Previous
            </button>

            <span>Page {page}</span>

            <button
              className="button button-muted"
              disabled={!hasMore || busy}
              onClick={() => loadAssignments(page + 1)}
            >
              Next
            </button>

          </div>

        </section>

      </main>

      <footer>
        <p>
          ParcelRakshak — Test Company Dashboard
        </p>
      </footer>

    </div>
  );
}