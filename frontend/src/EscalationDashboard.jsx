import { useEffect, useState } from 'react';

const API = '/api/complaints/companies/escalations';

async function request(path = '', options = {}) {

  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization:
        `Bearer ${localStorage.getItem('prToken') || ''}`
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

function EscalationCard({ item, onUpdated }) {

  const [days, setDays] = useState(7);
  const [remarks, setRemarks] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [history, setHistory] = useState(null);

  const escalated =
    item.assignment_status === 'Escalated';

  const canManage =
    item.is_active &&
    ['Assigned', 'Escalated']
      .includes(item.assignment_status) &&
    !['Resolved', 'Closed', 'Rejected']
      .includes(item.complaint_status);

  async function submitAction(event) {

    event.preventDefault();

    setBusy(true);
    setError('');

    try {

      const data = await request(
        `/${item.id}/action`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            action: escalated ? 'reopen' : 'extend',
            days: Number(days),
            remarks
          })
        }
      );

      setRemarks('');

      setHistory(null);

      onUpdated(data.message);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }

  async function loadHistory() {

    if (history) {
      setHistory(null);
      return;
    }

    setBusy(true);
    setError('');

    try {

      const data = await request(
        `/${item.id}/history`
      );

      setHistory(data);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }

  return (
    <article
      className="complaint-form"
      style={{ marginTop: '20px' }}
    >

      <div className="section-heading">

        <h3>{item.reference_id}</h3>

        <strong style={{
          color: escalated || item.is_overdue
            ? '#c62828'
            : '#128765'
        }}>
          {item.assignment_status}
        </strong>

      </div>

      <p><b>Company:</b> {item.company_name}</p>

      <p><b>Issue:</b> {item.issue_type}</p>

      <p>
        <b>Complaint Status:</b>{' '}
        {item.complaint_status}
      </p>

      <p>
        <b>Response Deadline:</b>{' '}
        {formatDate(item.response_due_at)}
      </p>

      {canManage && (

        <form onSubmit={submitAction}>

          <div className="form-grid">

            <label>
              Additional Deadline Days

              <input
                required
                type="number"
                min="1"
                max="30"
                value={days}
                onChange={e => setDays(e.target.value)}
              />

            </label>

            <label className="full-width">
              Admin Remarks

              <textarea
                required
                minLength={5}
                maxLength={2000}
                rows={3}
                value={remarks}
                onChange={e => setRemarks(e.target.value)}
                placeholder="Enter reason..."
              />

            </label>

          </div>

          <div className="form-bottom">

            <button
              className="button button-primary"
              disabled={busy}
            >
              {busy
                ? 'Processing...'
                : escalated
                  ? 'Reopen Assignment'
                  : 'Extend Deadline'}
            </button>

          </div>

        </form>

      )}

      <button
        type="button"
        className="button button-muted"
        disabled={busy}
        style={{ marginTop: '15px' }}
        onClick={loadHistory}
      >
        {history ? 'Hide History' : 'Escalation History'}
      </button>

      {error && (
        <div className="alert error-alert">
          {error}
        </div>
      )}

      {history && (
        <div style={{ marginTop: '20px' }}>

          <h3>Activity History</h3>

          {history.events.length === 0 && (
            <p>No escalation events yet.</p>
          )}

          {history.events.map(event => (
            <div
              className="feature-card"
              key={event.id}
            >
              <strong>{event.event_type}</strong>

              <p>{event.message}</p>

              <small>{formatDate(event.created_at)}</small>
            </div>
          ))}

          <h3>Admin Action History</h3>

          {history.actions.length === 0 && (
            <p>No admin actions recorded.</p>
          )}

          {history.actions.map(action => (
            <div
              className="feature-card"
              key={action.id}
            >
              <strong>{action.action_type}</strong>

              <p>{action.remarks}</p>

              <p>
                New Deadline: {formatDate(action.new_deadline)}
              </p>

              <small>
                {formatDate(action.created_at)}
              </small>

            </div>
          ))}

        </div>
      )}

    </article>
  );

}

export default function EscalationDashboard() {

  const [data, setData] = useState({
    stats: {
      escalated: 0,
      overdue: 0,
      awaiting: 0
    },
    assignments: [],
    hasMore: false
  });

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load(selectedPage = page) {

    setLoading(true);
    setError('');

    try {

      const result = await request(
        `?page=${selectedPage}`
      );

      setData(result);
      setPage(selectedPage);

    } catch (err) {

      setError(err.message);

    } finally {

      setLoading(false);

    }

  }

  useEffect(() => {
    load(1);
  }, []);

  function onUpdated(text) {
    setMessage(text);
    load(page);
  }

  return (
    <section
      className="content-section"
      id="escalation-management"
    >

      <div className="section-heading">

        <div>
          <p className="eyebrow">
            ESCALATION MANAGEMENT
          </p>

          <h2>Escalation Dashboard</h2>

          <p>
            Monitor deadlines and manage escalated test assignments.
          </p>
        </div>

        <button
          type="button"
          className="button button-muted"
          disabled={loading}
          onClick={() => load(page)}
        >
          Refresh
        </button>

      </div>

      <div className="about-content-grid">

        <article className="feature-card">
          <h3>Escalated Complaints</h3>

          <h2 style={{ color: '#c62828' }}>
            {data.stats.escalated}
          </h2>
        </article>

        <article className="feature-card">
          <h3>Overdue Complaints</h3>

          <h2 style={{ color: '#a66a13' }}>
            {data.stats.overdue}
          </h2>
        </article>

        <article className="feature-card">
          <h3>Awaiting Response</h3>

          <h2 style={{ color: '#128765' }}>
            {data.stats.awaiting}
          </h2>
        </article>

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

      <h3 style={{ marginTop: '30px' }}>
        Company Assignment Management
      </h3>

      {loading ? (
        <div className="empty-state">
          Loading assignments...
        </div>
      ) : data.assignments.length === 0 ? (
        <div className="empty-state">
          No assignments found.
        </div>
      ) : (
        data.assignments.map(item => (
          <EscalationCard
            key={item.id}
            item={item}
            onUpdated={onUpdated}
          />
        ))
      )}

      <div className="form-bottom">

        <button
          className="button button-muted"
          disabled={page <= 1 || loading}
          onClick={() => load(page - 1)}
        >
          Previous
        </button>

        <span>Page {page}</span>

        <button
          className="button button-muted"
          disabled={!data.hasMore || loading}
          onClick={() => load(page + 1)}
        >
          Next
        </button>

      </div>

    </section>
  );

}