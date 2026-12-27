import ComplaintTimeline from './ComplaintTimeline';
import { useEffect, useState } from 'react';

export default function EvidencePanel({
  referenceId,
  official = false
}) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  const api = `/api/complaints/evidence/${encodeURIComponent(referenceId)}`;

  function authHeaders() {
    return {
      Authorization: `Bearer ${localStorage.getItem('prToken') || ''}`
    };
  }

  // Load evidence when the panel opens
  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();

    async function loadEvidence() {
      setLoading(true);
      setError('');

      try {
        const response = await fetch(api, {
          headers: authHeaders(),
          signal: controller.signal
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || 'Could not load evidence.'
          );
        }

        setFiles(data.evidence || []);

      } catch (err) {
        if (err.name !== 'AbortError') {
          setFiles([]);
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadEvidence();

    return () => controller.abort();

  }, [api, open, refresh]);

  // Upload evidence
  async function uploadEvidence(event) {
    event.preventDefault();

    const form = event.currentTarget;

    setError('');
    setMessage('');

    if (!selectedFile) {
      setError('Please select a file.');
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setError('Maximum file size is 5 MB.');
      return;
    }

    if (!/\.(jpg|jpeg|png|pdf)$/i.test(selectedFile.name)) {
      setError('Only JPG, JPEG, PNG and PDF files are allowed.');
      return;
    }

    if (files.length >= 5) {
      setError('Maximum five evidence files are allowed.');
      return;
    }

    setBusy(true);

    try {
      const formData = new FormData();
      formData.append('evidence', selectedFile);

      const response = await fetch(api, {
        method: 'POST',
        headers: authHeaders(),
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || 'Evidence upload failed.'
        );
      }

      setMessage('Evidence uploaded successfully.');
      setSelectedFile(null);

      form.reset();

      setRefresh(value => value + 1);

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Download evidence
  async function downloadEvidence(file) {
    setError('');
    setMessage('');
    setBusy(true);

    try {
      const response = await fetch(
        `${api}/${file.id}/download`,
        {
          headers: authHeaders()
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(
          data.message || 'Evidence download failed.'
        );
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');

      link.href = url;
      link.download = file.file_name;
      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Official verification
  async function verifyEvidence(fileId, status) {
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch(
        `${api}/${fileId}/verify`,
        {
          method: 'PATCH',
          headers: {
            ...authHeaders(),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ status })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || 'Verification failed.'
        );
      }

      setMessage(`Evidence status updated to ${status}.`);

      setFiles(current =>
        current.map(file =>
          file.id === fileId
            ? { ...file, ...data.evidence }
            : file
        )
      );

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function statusColor(status) {
    if (status === 'Verified') {
      return '#15803d';
    }

    if (status === 'Rejected') {
      return '#dc2626';
    }

    return '#a16207';
  }

  return (
    <div
      className="complaint-form"
      style={{
        marginTop: '20px',
        padding: '20px',
        borderRadius: '12px'
      }}
    >
      <h3>Supporting Evidence</h3>

      <p>Complaint ID: {referenceId}</p>

      <button
        type="button"
        className="button button-muted"
        disabled={busy}
        onClick={() => setOpen(value => !value)}
      >
        {open
          ? 'Hide Evidence'
          : official
            ? 'View and Verify Evidence'
            : 'Manage Evidence'}
      </button>
      <ComplaintTimeline referenceId={referenceId} />
      {open && (
        <div style={{ marginTop: '20px' }}>

          {!official && (
            <form onSubmit={uploadEvidence}>
              <div
                style={{
                  border: '2px dashed #b8cec9',
                  borderRadius: '12px',
                  padding: '24px',
                  background: '#f5faf9'
                }}
              >
                <h3>Upload Evidence</h3>

                <p>
                  Upload parcel photos, invoices or
                  delivery screenshots.
                </p>

                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  disabled={busy || loading || files.length >= 5}
                  onChange={event =>
                    setSelectedFile(
                      event.target.files?.[0] || null
                    )
                  }
                />

                <p>
                  JPG, JPEG, PNG, PDF.
                  Maximum 5 MB per file.
                </p>

                <p>{files.length} / 5 files uploaded</p>

                <button
                  type="submit"
                  className="button button-primary"
                  disabled={
                    busy ||
                    loading ||
                    !selectedFile ||
                    files.length >= 5
                  }
                >
                  {busy ? 'Please wait...' : 'Upload Evidence'}
                </button>
              </div>
            </form>
          )}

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

          <div style={{ marginTop: '25px' }}>
            <div className="section-heading compact">
              <h3>Uploaded Evidence</h3>

              <button
                type="button"
                className="button button-muted"
                disabled={busy || loading}
                onClick={() => setRefresh(value => value + 1)}
              >
                Refresh
              </button>
            </div>

            {loading ? (
              <p>Loading evidence...</p>
            ) : files.length === 0 ? (
              <p>No evidence uploaded yet.</p>
            ) : (
              files.map(file => (
                <div
                  key={file.id}
                  style={{
                    padding: '18px',
                    marginBottom: '12px',
                    border: '1px solid #dce5e8',
                    borderRadius: '10px',
                    background: '#ffffff',
                    overflowWrap: 'anywhere'
                  }}
                >
                  <h4>{file.file_name}</h4>

                  <p>
                    File size: {(file.file_size / 1024).toFixed(1)} KB
                  </p>

                  <p>
                    Uploaded:{' '}
                    {new Date(file.created_at).toLocaleString()}
                  </p>

                  <p>
                    Verification:{' '}
                    <strong
                      style={{
                        color: statusColor(file.verification_status)
                      }}
                    >
                      {file.verification_status}
                    </strong>
                  </p>

                  <div
                    style={{
                      display: 'flex',
                      gap: '10px',
                      flexWrap: 'wrap'
                    }}
                  >
                    <button
                      type="button"
                      className="button button-muted"
                      disabled={busy}
                      onClick={() => downloadEvidence(file)}
                    >
                      Download
                    </button>

                    {official && (
                      <>
                        <button
                          type="button"
                          className="button button-primary"
                          disabled={busy}
                          onClick={() =>
                            verifyEvidence(file.id, 'Verified')
                          }
                        >
                          Verify
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          style={{
                            background: '#dc2626',
                            color: 'white',
                            border: 'none',
                            padding: '10px 18px',
                            borderRadius: '8px',
                            cursor: 'pointer'
                          }}
                          onClick={() =>
                            verifyEvidence(file.id, 'Rejected')
                          }
                        >
                          Reject
                        </button>

                        <button
                          type="button"
                          className="button button-muted"
                          disabled={busy}
                          onClick={() =>
                            verifyEvidence(file.id, 'Pending')
                          }
                        >
                          Mark Pending
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
