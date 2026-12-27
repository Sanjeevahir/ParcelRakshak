
import { useEffect, useState } from 'react';

export default function ComplaintTimeline({ referenceId }) {
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();

    async function loadHistory() {
      setLoading(true);
      setError('');

      try {
        const response = await fetch(
          `/api/complaints/history/${encodeURIComponent(referenceId)}?page=${page}`,
          {
            headers: {
              Authorization: `Bearer ${
                localStorage.getItem('prToken') || ''
              }`
            },
            signal: controller.signal
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || 'Could not load complaint history.'
          );
        }

        setEvents(data.events || []);
        setHasMore(Boolean(data.hasMore));

      } catch (err) {
        if (err.name !== 'AbortError') {
          setEvents([]);
          setHasMore(false);
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadHistory();

    return () => controller.abort();

  }, [referenceId, open, refresh, page]);

  function getStatusColor(status) {
    if (['Resolved', 'Verified'].includes(status)) {
      return '#15803d';
    }

    if (status === 'Rejected') {
      return '#dc2626';
    }

    if (['Under Review', 'In Progress'].includes(status)) {
      return '#2563eb';
    }

    return '#a16207';
  }

  return (
    <div
      style={{
        marginTop: '20px',
        padding: '20px',
        border: '1px solid #dce5e8',
        borderRadius: '12px',
        background: '#ffffff'
      }}
    >
      <h3>Complaint History & Timeline</h3>

      <button
        type="button"
        className="button button-muted"
        onClick={() => setOpen(value => !value)}
      >
        {open ? 'Hide Timeline' : 'View Timeline'}
      </button>

      {open && (
        <div style={{ marginTop: '24px' }}>

          <div className="section-heading compact">
            <h3>Activity History</h3>

            <button
              type="button"
              className="button button-muted"
              disabled={loading}
              onClick={() =>
                setRefresh(value => value + 1)
              }
            >
              Refresh
            </button>
          </div>

          {error && (
            <div className="alert error-alert" role="alert">
              {error}
            </div>
          )}

          {loading ? (
            <p>Loading complaint history...</p>
          ) : events.length === 0 ? (
            <p>No activity history found.</p>
          ) : (
            <div
              style={{
                borderLeft: '3px solid #159a78',
                paddingLeft: '24px',
                marginLeft: '10px'
              }}
            >
              {events.map(event => (
                <article
                  key={event.id}
                  style={{
                    position: 'relative',
                    marginBottom: '28px',
                    padding: '18px',
                    background: '#f5f9fa',
                    borderRadius: '10px'
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: '-32px',
                      top: '24px',
                      width: '13px',
                      height: '13px',
                      borderRadius: '50%',
                      background: '#159a78',
                      border: '2px solid white'
                    }}
                  />

                  <h4 style={{ marginTop: 0 }}>
                    {event.event_type}
                  </h4>

                  <p>{event.message}</p>

                  {event.status && (
                    <p>
                      <strong
                        style={{
                          color: getStatusColor(event.status)
                        }}
                      >
                        {event.status}
                      </strong>
                    </p>
                  )}

                  <small style={{ color: '#64748b' }}>
                    {new Date(event.created_at).toLocaleString()}
                  </small>
                </article>
              ))}
            </div>
          )}

          <div className="form-bottom">
            <button
              type="button"
              className="button button-muted"
              disabled={loading || page === 1}
              onClick={() => setPage(value => value - 1)}
            >
              Previous
            </button>

            <span>Page {page}</span>

            <button
              type="button"
              className="button button-muted"
              disabled={loading || !hasMore}
              onClick={() => setPage(value => value + 1)}
            >
              Next
            </button>
          </div>

        </div>
      )}
    </div>
  );
}
