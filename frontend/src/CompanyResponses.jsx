import { useEffect, useState } from 'react';

const API = '/api/complaints/company-portal';

async function request(path, token, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }

  return data;
}

function formatDate(value) {
  return value
    ? new Date(value).toLocaleString('en-IN')
    : '—';
}

const statusColors = {
  Pending: '#a66a13',
  Approved: '#128765',
  Rejected: '#c62828'
};

// COMMON RESPONSE CARD

function ResponseCard({ item, children }) {
  return (
    <article
      className="complaint-form"
      style={{ marginTop: '15px' }}
    >
      <div className="section-heading">
        <h3>{item.response_type}</h3>

        <strong
          style={{
            color: statusColors[item.review_status]
          }}
        >
          {item.review_status}
        </strong>
      </div>

      {item.reference_id && (
        <p>
          <b>Complaint:</b> {item.reference_id}
        </p>
      )}

      {item.company_name && (
        <p>
          <b>Company:</b> {item.company_name}
        </p>
      )}

      {item.representative_name && (
        <p>
          <b>Representative:</b>{' '}
          {item.representative_name}
        </p>
      )}

      <p><b>Response Message:</b></p>

      <p style={{
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere'
      }}>
        {item.response_message}
      </p>

      {item.resolution_details && (
        <>
          <p><b>Resolution Details:</b></p>

          <p style={{
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere'
          }}>
            {item.resolution_details}
          </p>
        </>
      )}

      {item.admin_remarks && (
        <p style={{ overflowWrap: 'anywhere' }}>
          <b>Admin Remarks:</b> {item.admin_remarks}
        </p>
      )}

      <p>
        <b>Submitted:</b>{' '}
        {formatDate(item.created_at)}
      </p>

      {item.reviewed_at && (
        <p>
          <b>Reviewed:</b>{' '}
          {formatDate(item.reviewed_at)}
        </p>
      )}

      {children}

    </article>
  );
}

// PAGINATION

function Pagination({ page, hasMore, busy, setPage }) {
  return (
    <div className="form-bottom">

      <button
        type="button"
        className="button button-muted"
        disabled={page <= 1 || busy}
        onClick={() => setPage(page - 1)}
      >
        Previous
      </button>

      <span>Page {page}</span>

      <button
        type="button"
        className="button button-muted"
        disabled={!hasMore || busy}
        onClick={() => setPage(page + 1)}
      >
        Next
      </button>

    </div>
  );
}

// COMMON RESPONSE LOADING HOOK

function useResponses(path, token, enabled, page, revision) {
  const [responses, setResponses] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!enabled || !token) return;

    let cancelled = false;

    setLoading(true);
    setError('');

    const separator = path.includes('?') ? '&' : '?';

    request(
      `${path}${separator}page=${page}`,
      token
    )
      .then(data => {
        if (!cancelled) {
          setResponses(data.responses || []);
          setHasMore(Boolean(data.hasMore));
        }
      })
      .catch(err => {
        if (!cancelled) {
          setResponses([]);
          setHasMore(false);
          setError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };

  }, [path, token, enabled, page, revision]);

  return { responses, hasMore, loading, error };
}

// COMPANY RESPONSE SUBMISSION PANEL

export function CompanyResponsePanel({ assignment, token }) {
  const [open, setOpen] = useState(false);

  const [form, setForm] = useState({
    responseType: 'Progress Update',
    responseMessage: '',
    resolutionDetails: ''
  });

  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [submitError, setSubmitError] = useState('');

  const path = `/responses/${assignment.id}`;

  const {
    responses,
    hasMore,
    loading,
    error
  } = useResponses(path, token, open, page, revision);

  const hasPending = responses.some(
    item => item.review_status === 'Pending'
  );

  const canRespond =
    ['Assigned', 'Responded'].includes(
      assignment.assignment_status
    ) &&
    !['Resolved', 'Closed', 'Rejected'].includes(
      assignment.complaint_status
    );

  function update(field, value) {
    setForm(current => ({
      ...current,
      [field]: value
    }));
  }

  async function submitResponse(event) {
    event.preventDefault();

    setBusy(true);
    setMessage('');
    setSubmitError('');

    try {
      const data = await request(path, token, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          resolutionDetails:
            form.responseType === 'Resolution Proposed'
              ? form.resolutionDetails
              : ''
        })
      });

      setMessage(data.message);

      setForm({
        responseType: 'Progress Update',
        responseMessage: '',
        resolutionDetails: ''
      });

      setPage(1);
      setRevision(value => value + 1);

    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: '20px' }}>

      <button
        type="button"
        className="button button-muted"
        onClick={() => setOpen(value => !value)}
      >
        {open ? 'Hide Responses' : 'Company Response & History'}
      </button>

      {open && (
        <div style={{ marginTop: '20px' }}>

          {canRespond && (
            <form
              className="complaint-form"
              onSubmit={submitResponse}
            >
              <h3>Submit Company Response</h3>

              <div className="form-grid">

                <label className="full-width">
                  Response Type

                  <select
                    value={form.responseType}
                    onChange={e =>
                      update('responseType', e.target.value)
                    }
                  >
                    <option value="Progress Update">
                      Progress Update
                    </option>

                    <option value="Resolution Proposed">
                      Resolution Proposed
                    </option>
                  </select>
                </label>

                <label className="full-width">
                  Response Message

                  <textarea
                    required
                    rows={5}
                    minLength={10}
                    maxLength={4000}
                    value={form.responseMessage}
                    onChange={e =>
                      update('responseMessage', e.target.value)
                    }
                    placeholder="Enter complaint investigation details..."
                  />
                </label>

                {form.responseType === 'Resolution Proposed' && (
                  <label className="full-width">
                    Resolution Details

                    <textarea
                      required
                      rows={5}
                      minLength={10}
                      maxLength={4000}
                      value={form.resolutionDetails}
                      onChange={e =>
                        update('resolutionDetails', e.target.value)
                      }
                      placeholder="Describe the proposed solution..."
                    />
                  </label>
                )}

              </div>

              {hasPending && (
                <div className="empty-state">
                  A response is awaiting admin review.
                </div>
              )}

              <div className="form-bottom">
                <button
                  className="button button-primary"
                  disabled={
                    busy ||
                    loading ||
                    hasPending ||
                    page !== 1 ||
                    Boolean(error)
                  }
                >
                  {busy ? 'Submitting...' : 'Submit Response'}
                </button>
              </div>

              {message && (
                <div className="alert success-alert">
                  {message}
                </div>
              )}

              {submitError && (
                <div className="alert error-alert">
                  {submitError}
                </div>
              )}

            </form>
          )}

          <div
            className="section-heading"
            style={{ marginTop: '25px' }}
          >
            <h3>Response History</h3>

            <button
              type="button"
              className="button button-muted"
              disabled={loading || busy}
              onClick={() => setRevision(value => value + 1)}
            >
              Refresh
            </button>
          </div>

          {error && (
            <div className="alert error-alert">
              {error}
            </div>
          )}

          {loading ? (
            <div className="empty-state">
              Loading responses...
            </div>
          ) : responses.length === 0 ? (
            <div className="empty-state">
              No responses submitted yet.
            </div>
          ) : (
            responses.map(item => (
              <ResponseCard key={item.id} item={item} />
            ))
          )}

          <Pagination
            page={page}
            hasMore={hasMore}
            busy={loading || busy}
            setPage={setPage}
          />

        </div>
      )}

    </div>
  );
}

// ADMIN RESPONSE REVIEW CARD

function AdminReviewCard({ item, token, onReviewed }) {
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function review(decision) {
    setError('');

    if (
      decision === 'Rejected' &&
      remarks.trim().length < 5
    ) {
      setError('Enter a reason for rejecting the response.');
      return;
    }

    if (
      decision === 'Approved' &&
      item.response_type === 'Resolution Proposed' &&
      !window.confirm(
        'Approve this resolution and mark the complaint as Resolved?'
      )
    ) {
      return;
    }

    setBusy(true);

    try {
      const data = await request(
        `/admin/responses/${item.id}`,
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({
            decision,
            adminRemarks: remarks
          })
        }
      );

      onReviewed(data.message);

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ResponseCard item={item}>

      {item.review_status === 'Pending' && (
        <div style={{ marginTop: '20px' }}>

          <label>
            Admin Remarks

            <textarea
              rows={3}
              maxLength={2000}
              value={remarks}
              onChange={e => setRemarks(e.target.value)}
              placeholder="Enter review remarks..."
            />
          </label>

          <div
            className="form-bottom"
            style={{
              justifyContent: 'flex-start',
              flexWrap: 'wrap'
            }}
          >

            <button
              type="button"
              className="button button-primary"
              disabled={busy}
              onClick={() => review('Approved')}
            >
              Approve Response
            </button>

            <button
              type="button"
              className="button"
              style={{
                background: '#c62828',
                color: 'white'
              }}
              disabled={busy}
              onClick={() => review('Rejected')}
            >
              Reject Response
            </button>

          </div>

          {error && (
            <div className="alert error-alert">
              {error}
            </div>
          )}

        </div>
      )}

    </ResponseCard>
  );
}

// ADMIN RESPONSE DASHBOARD

export function AdminResponseDashboard() {
  const token = localStorage.getItem('prToken') || '';

  const [filter, setFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');

  const {
    responses,
    hasMore,
    loading,
    error
  } = useResponses(
    `/admin/responses?status=${filter}`,
    token,
    true,
    page,
    revision
  );

  function onReviewed(text) {
    setMessage(text);
    setPage(1);
    setRevision(value => value + 1);
  }

  return (
    <section
      className="content-section"
      id="company-responses"
    >

      <div className="section-heading">

        <div>
          <p className="eyebrow">RESPONSE MANAGEMENT</p>
          <h2>Company Response Dashboard</h2>

          <p>
            Review test company responses and proposed resolutions.
          </p>
        </div>

        <button
          type="button"
          className="button button-muted"
          disabled={loading}
          onClick={() => setRevision(value => value + 1)}
        >
          Refresh
        </button>

      </div>

      <div className="about-content-grid">

        {['Pending', 'Approved', 'Rejected'].map(status => (
          <article className="feature-card" key={status}>

            <h3>{status}</h3>

            <h2 style={{ color: statusColors[status] }}>
              {responses.filter(
                item => item.review_status === status
              ).length}
            </h2>

          </article>
        ))}

      </div>

      <p>Statistics reflect the current page and filter.</p>

      <div
        className="complaint-form"
        style={{ marginTop: '20px' }}
      >

        <label>
          Filter Responses

          <select
            value={filter}
            onChange={e => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">All Responses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </label>

      </div>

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

      {loading ? (
        <div className="empty-state">
          Loading company responses...
        </div>
      ) : responses.length === 0 ? (
        <div className="empty-state">
          No company responses found.
        </div>
      ) : (
        responses.map(item => (
          <AdminReviewCard
            key={item.id}
            item={item}
            token={token}
            onReviewed={onReviewed}
          />
        ))
      )}

      <Pagination
        page={page}
        hasMore={hasMore}
        busy={loading}
        setPage={setPage}
      />

    </section>
  );
}

// USER APPROVED RESPONSE PANEL

export function UserResponsePanel({ referenceId }) {
  const token = localStorage.getItem('prToken') || '';

  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);

  const {
    responses,
    hasMore,
    loading,
    error
  } = useResponses(
    `/user/responses/${encodeURIComponent(referenceId)}`,
    token,
    open,
    page,
    revision
  );

  return (
    <article
      className="complaint-form"
      style={{ marginBottom: '15px' }}
    >
      <h3>Company Responses</h3>

      <p>Complaint ID: {referenceId}</p>

      <button
        type="button"
        className="button button-muted"
        onClick={() => setOpen(value => !value)}
      >
        {open ? 'Hide Responses' : 'View Company Responses'}
      </button>

      {open && (
        <div style={{ marginTop: '15px' }}>

          <button
            type="button"
            className="button button-muted"
            disabled={loading}
            onClick={() => setRevision(value => value + 1)}
          >
            Refresh
          </button>

          {error && (
            <div className="alert error-alert">
              {error}
            </div>
          )}

          {loading ? (
            <div className="empty-state">
              Loading responses...
            </div>
          ) : responses.length === 0 ? (
            <div className="empty-state">
              No approved company responses available.
            </div>
          ) : (
            responses.map(item => (
              <ResponseCard key={item.id} item={item} />
            ))
          )}

          <Pagination
            page={page}
            hasMore={hasMore}
            busy={loading}
            setPage={setPage}
          />

        </div>
      )}

    </article>
  );
}