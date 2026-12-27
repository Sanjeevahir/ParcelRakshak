import { CompanyAccountManager } from './CompanyPortal';
import { useEffect, useState } from 'react';

const API = '/api/complaints/companies';

const serviceNames = {
  ecommerce: 'E-Commerce',
  courier: 'Courier Service',
  india_post: 'India Post'
};

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${
        localStorage.getItem('prToken') || ''
      }`,
      ...options.headers
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }

  return data;
}

export default function CompanyManagement({
  complaints = []
}) {
  const [companies, setCompanies] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [companyName, setCompanyName] = useState('');
  const [serviceType, setServiceType] = useState('ecommerce');

  const [referenceId, setReferenceId] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [responseDays, setResponseDays] = useState(7);
  const [confirmTest, setConfirmTest] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const eligibleComplaints = complaints.filter(item =>
    !['Resolved', 'Closed', 'Rejected'].includes(item.status)
  );

  const selectedComplaint = eligibleComplaints.find(
    item => item.reference_id === referenceId
  );

  const matchingCompanies = companies.filter(company =>
    company.is_active &&
    company.is_test &&
    company.service_type === selectedComplaint?.service_type
  );

  // Load company directory and assignments
  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError('');

      try {
        const [companyData, assignmentData] =
          await Promise.all([
            request('/directory', {
              signal: controller.signal
            }),

            request(`/assignments?page=${page}`, {
              signal: controller.signal
            })
          ]);

        setCompanies(companyData.companies || []);
        setAssignments(assignmentData.assignments || []);
        setHasMore(Boolean(assignmentData.hasMore));

      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    load();

    return () => controller.abort();

  }, [page, refresh]);

  // Register new test company
  async function registerCompany(event) {
    event.preventDefault();

    setBusy(true);
    setMessage('');
    setError('');

    try {
      const data = await request('/directory', {
        method: 'POST',

        body: JSON.stringify({
          companyName,
          serviceType
        })
      });

      setMessage(data.message);
      setCompanyName('');
      setRefresh(value => value + 1);

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
    }
  }

  // Activate or deactivate company
  async function toggleCompany(company) {
    setBusy(true);
    setMessage('');
    setError('');

    try {
      const data = await request(
        `/directory/${company.id}/status`,
        {
          method: 'PATCH',

          body: JSON.stringify({
            isActive: !company.is_active
          })
        }
      );

      setMessage(data.message);
      setRefresh(value => value + 1);

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
    }
  }

  // Assign test complaint
  async function assignComplaint(event) {
    event.preventDefault();

    setBusy(true);
    setMessage('');
    setError('');

    try {
      if (
        !selectedComplaint ||
        !matchingCompanies.some(
          company => String(company.id) === companyId
        ) ||
        !confirmTest
      ) {
        throw new Error(
          'Select valid complaint and test company details.'
        );
      }

      const data = await request('/assignments', {
        method: 'POST',

        body: JSON.stringify({
          referenceId,
          companyId,
          responseDays: Number(responseDays),
          confirmTest
        })
      });

      setMessage(data.message);

      setReferenceId('');
      setCompanyId('');
      setResponseDays(7);
      setConfirmTest(false);

      setPage(1);
      setRefresh(value => value + 1);

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="content-section"
      id="company-management"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">COMPANY ADMINISTRATION</p>
          <h2>Company Management</h2>

          <p>
            Manage test companies and assign complaints.
          </p>
        </div>

        <button
          type="button"
          className="button button-muted"
          disabled={busy || loading}
          onClick={() => setRefresh(value => value + 1)}
        >
          Refresh
        </button>
      </div>

      <div className="about-content-grid">
        <article className="about-info-card">
          <h3>Listed Companies</h3>
          <h2>{companies.length}</h2>
        </article>

        <article className="about-info-card">
          <h3>Active Companies</h3>

          <h2 style={{ color: '#15803d' }}>
            {companies.filter(c => c.is_active).length}
          </h2>
        </article>

        <article className="about-info-card">
          <h3>Assignments on This Page</h3>

          <h2>{assignments.length}</h2>
        </article>
      </div>

      {message && (
        <div className="alert success-alert" role="status">
          {message}
        </div>
      )}

      {error && (
        <div className="alert error-alert" role="alert">
          {error}
        </div>
      )}

      {/* Company registration */}

      <div
        className="complaint-form"
        style={{ marginTop: '30px' }}
      >
        <h3>Register Test Company</h3>

        <form onSubmit={registerCompany}>
          <div className="form-grid">

            <label>
              Company Name

              <input
                required
                minLength={2}
                maxLength={150}
                value={companyName}
                disabled={busy}
                placeholder="Enter test company name"
                onChange={event =>
                  setCompanyName(event.target.value)
                }
              />
            </label>

            <label>
              Service Category

              <select
                value={serviceType}
                disabled={busy}
                onChange={event =>
                  setServiceType(event.target.value)
                }
              >
                {Object.entries(serviceNames).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </label>

          </div>

          <div className="form-bottom">
            <button
              type="submit"
              className="button button-primary"
              disabled={busy}
            >
              Register Company
            </button>
          </div>
        </form>
      </div>

      {/* Company directory */}

      <div
        className="complaint-form"
        style={{ marginTop: '25px' }}
      >
        <h3>Company Directory</h3>

        {loading && companies.length === 0 ? (
          <p>Loading companies...</p>
        ) : companies.length === 0 ? (
          <p>No companies registered.</p>
        ) : (
          companies.map(company => (
            <article
              className="complaint-row"
              key={company.id}
            >
              <div>
                <b>{company.company_name}</b>

                <p>
                  {serviceNames[company.service_type]}
                </p>

                <small>Test Company</small>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'center',
                  flexWrap: 'wrap'
                }}
              >
                <strong
                  style={{
                    color: company.is_active
                      ? '#15803d'
                      : '#dc2626'
                  }}
                >
                  {company.is_active
                    ? 'Active'
                    : 'Inactive'}
                </strong>

                <button
                  type="button"
                  className="button button-muted"
                  disabled={busy || loading}
                  onClick={() => toggleCompany(company)}
                >
                  {company.is_active
                    ? 'Deactivate'
                    : 'Activate'}
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Complaint assignment */}

      <div
        className="complaint-form"
        style={{ marginTop: '25px' }}
      >
        <h3>Assign Complaint to Company</h3>

        <form onSubmit={assignComplaint}>
          <div className="form-grid">

            <label>
              Select Complaint

              <select
                required
                disabled={busy}
                value={referenceId}
                onChange={event => {
                  setReferenceId(event.target.value);
                  setCompanyId('');
                  setConfirmTest(false);
                }}
              >
                <option value="">
                  Select a test complaint
                </option>

                {eligibleComplaints.map(item => (
                  <option
                    key={item.id}
                    value={item.reference_id}
                  >
                    {item.reference_id} - {item.company_name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Select Company

              <select
                required
                value={companyId}
                disabled={busy || !selectedComplaint}
                onChange={event =>
                  setCompanyId(event.target.value)
                }
              >
                <option value="">
                  Select a matching company
                </option>

                {matchingCompanies.map(company => (
                  <option
                    key={company.id}
                    value={String(company.id)}
                  >
                    {company.company_name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Response Deadline (Days)

              <input
                type="number"
                required
                min={1}
                max={30}
                value={responseDays}
                disabled={busy}
                onChange={event =>
                  setResponseDays(event.target.value)
                }
              />
            </label>

          </div>

          {selectedComplaint &&
            matchingCompanies.length === 0 && (
              <p>No active matching test company available.</p>
            )}

          <label
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              marginTop: '20px',
              gap: '10px'
            }}
          >
            <input
              type="checkbox"
              required
              checked={confirmTest}
              disabled={busy}
              style={{ width: 'auto' }}
              onChange={event =>
                setConfirmTest(event.target.checked)
              }
            />

            I confirm this complaint is for testing only.
          </label>

          <div className="form-bottom">
            <button
              className="button button-primary"
              type="submit"
              disabled={
                busy ||
                loading ||
                !selectedComplaint ||
                !companyId ||
                !confirmTest
              }
            >
              {busy
                ? 'Please wait...'
                : 'Assign Complaint'}
            </button>
          </div>
        </form>
      </div>

      {/* Assignment history */}

      <div
        className="complaint-form"
        style={{ marginTop: '25px' }}
      >
        <h3>Complaint Assignment History</h3>

        {assignments.length === 0 ? (
          <div className="empty-state">
            No complaints assigned yet.
          </div>
        ) : (
          assignments.map(item => (
            <article
              key={item.id}
              className="about-info-card"
              style={{ marginBottom: '15px' }}
            >
              <h3>{item.reference_id}</h3>

              <p>
                <strong>Assigned Company:</strong>{' '}
                {item.company_name}
              </p>

              <p>
                <strong>Issue:</strong>{' '}
                {item.issue_type}
              </p>

              <p>
                <strong>Assignment Status:</strong>{' '}
                {item.assignment_status}
              </p>

              <p>
                <strong>Assigned At:</strong>{' '}
                {new Date(item.assigned_at).toLocaleString()}
              </p>

              <p>
                <strong>Response Deadline:</strong>{' '}
                {new Date(item.response_due_at).toLocaleString()}
              </p>

              <strong
                style={{
                  color: item.is_overdue
                    ? '#dc2626'
                    : '#15803d'
                }}
              >
                {item.is_overdue
                  ? 'Response Overdue'
                  : item.assignment_status === 'Assigned'
                    ? 'Awaiting Response'
                    : item.assignment_status}
              </strong>
            </article>
          ))
        )}

        <div className="form-bottom">
          <button
            type="button"
            className="button button-muted"
            disabled={page === 1 || loading || busy}
            onClick={() => setPage(value => value - 1)}
          >
            Previous
          </button>

          <span>Page {page}</span>

          <button
            type="button"
            className="button button-muted"
            disabled={!hasMore || loading || busy}
            onClick={() => setPage(value => value + 1)}
          >
            Next
          </button>
        </div>
      </div>
      <CompanyAccountManager companies={companies} />
    </section>
  );
}
