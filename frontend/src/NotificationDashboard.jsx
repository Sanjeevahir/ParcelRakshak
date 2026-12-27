
import { useEffect, useState } from 'react';

export default function NotificationDashboard({
  official = false
}) {
  const [open, setOpen] = useState(official);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [stats, setStats] = useState({});
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const base = '/api/complaints/notifications';

  function authHeaders() {
    return {
      Authorization: `Bearer ${
        localStorage.getItem('prToken') || ''
      }`
    };
  }

  // Retrieve notifications and unread count
  useEffect(() => {
    const controller = new AbortController();

    async function loadNotifications() {
      setLoading(true);

      try {
        const endpoint = official
          ? '/official/list'
          : '/me';

        const response = await fetch(
          `${base}${endpoint}?page=${page}`,
          {
            headers: authHeaders(),
            signal: controller.signal
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || 'Could not load notifications.'
          );
        }

        setNotifications(data.notifications || []);
        setUnread(Number(data.unread || 0));
        setStats(data.stats || {});
        setHasMore(Boolean(data.hasMore));
        setError('');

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

    loadNotifications();

    return () => controller.abort();

  }, [official, page, refresh]);

  // Automatic refresh every 15 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setRefresh(value => value + 1);
    }, 15000);

    return () => clearInterval(timer);
  }, []);

  async function markRead(id = null) {
    setBusy(true);
    setError('');

    try {
      const endpoint = id
        ? `/me/${id}/read`
        : '/me/read-all';

      const response = await fetch(
        `${base}${endpoint}`,
        {
          method: 'PATCH',
          headers: authHeaders()
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || 'Could not update notification.'
        );
      }

      setRefresh(value => value + 1);

    } catch (err) {
      setError(err.message);

    } finally {
      setBusy(false);
    }
  }

  function statusColor(status) {
    if (status === 'Sent') return '#15803d';
    if (status === 'Failed') return '#dc2626';
    if (status === 'Processing') return '#2563eb';

    return '#a16207';
  }

  function formatDate(value) {
    return value
      ? new Date(value).toLocaleString()
      : 'Not available';
  }

  const summaryCards = [
    ['Total Emails', stats.total || 0, '#17334c'],
    ['Sent', stats.sent || 0, '#15803d'],
    ['Pending', stats.pending || 0, '#a16207'],
    ['Processing', stats.processing || 0, '#2563eb'],
    ['Failed', stats.failed || 0, '#dc2626']
  ];

  const content = (
    <>
      <div className="section-heading compact">
        <div>
          <h3 style={{ margin: 0 }}>
            {official
              ? 'Email Delivery History'
              : 'Notifications'}
          </h3>

          {!official && (
            <small>{unread} unread notifications</small>
          )}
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

      {!official && (
        <button
          type="button"
          className="button button-muted"
          disabled={busy || unread === 0}
          onClick={() => markRead()}
          style={{ marginBottom: '15px' }}
        >
          Mark All as Read
        </button>
      )}

      {error && (
        <div className="alert error-alert" role="alert">
          {error}
        </div>
      )}

      {loading && notifications.length === 0 ? (
        <div className="empty-state">
          Loading notifications...
        </div>
      ) : notifications.length === 0 ? (
        <div className="empty-state">
          No notifications yet.
        </div>
      ) : (
        notifications.map(item => (
          <article
            key={item.id}
            style={{
              padding: '16px',
              marginBottom: '12px',
              border: '1px solid #dce6eb',
              borderLeft:
                !official && !item.read_at
                  ? '4px solid #159a78'
                  : '1px solid #dce6eb',
              borderRadius: '10px',
              background:
                !official && !item.read_at
                  ? '#edf7f4'
                  : '#ffffff',
              overflowWrap: 'anywhere'
            }}
          >
            <h4 style={{ margin: '0 0 10px' }}>
              {item.subject}
            </h4>

            <p>
              <strong>Complaint:</strong>{' '}
              {item.reference_id}
            </p>

            {official ? (
              <>
                <p>
                  Delivery status:{' '}
                  <strong
                    style={{
                      color: statusColor(item.status)
                    }}
                  >
                    {item.status}
                  </strong>
                </p>

                <p>Attempts: {item.attempts}</p>

                <p>Sent: {formatDate(item.sent_at)}</p>

                {item.error_message && (
                  <p style={{ color: '#dc2626' }}>
                    Error: {item.error_message}
                  </p>
                )}
              </>
            ) : (
              <>
                <p
                  style={{
                    whiteSpace: 'pre-wrap',
                    fontSize: '13px',
                    lineHeight: 1.7
                  }}
                >
                  {item.message}
                </p>

                {!item.read_at && (
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={busy}
                    onClick={() => markRead(item.id)}
                  >
                    Mark as Read
                  </button>
                )}
              </>
            )}

            <p style={{ fontSize: '11px', color: '#64748b' }}>
              {formatDate(item.created_at)}
            </p>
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
    </>
  );

  // Separate official dashboard
  if (official) {
    return (
      <section
        className="content-section"
        id="email-delivery"
      >
        <div className="section-heading">
          <div>
            <p className="eyebrow">NOTIFICATION MANAGEMENT</p>
            <h2>Email Notification Dashboard</h2>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '15px',
            marginBottom: '25px'
          }}
        >
          {summaryCards.map(([label, value, color]) => (
            <article
              className="about-info-card"
              key={label}
            >
              <h3>{label}</h3>

              <h2 style={{ color }}>{value}</h2>
            </article>
          ))}
        </div>

        <div className="complaint-form">
          {content}
        </div>
      </section>
    );
  }

  // User notification bell
  return (
    <div>
      <button
        type="button"
        className="language-button"
        title="Notifications"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        style={{ position: 'relative' }}
      >
        <span style={{ fontSize: '19px' }}>🔔</span>

        {unread > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-6px',
              right: '-7px',
              background: '#dc2626',
              color: '#fff',
              borderRadius: '20px',
              padding: '3px 6px',
              fontSize: '10px'
            }}
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          aria-label="Notification panel"
          style={{
            position: 'fixed',
            top: '90px',
            right: '20px',
            width: 'min(400px, calc(100vw - 40px))',
            maxHeight: 'calc(100vh - 110px)',
            overflowY: 'auto',
            zIndex: 100,
            background: '#ffffff',
            border: '1px solid #dce6eb',
            borderRadius: '15px',
            padding: '20px',
            boxShadow: '0 15px 50px #102b4633'
          }}
        >
          <button
            type="button"
            className="language-button"
            onClick={() => setOpen(false)}
            style={{ marginBottom: '15px' }}
          >
            Close ×
          </button>

          {content}
        </div>
      )}
    </div>
  );
}
