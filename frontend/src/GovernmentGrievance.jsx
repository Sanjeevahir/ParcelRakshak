import { useState } from 'react';

const API = '/api/complaints/grievances';

const CHANNELS = {

  NCH: {
    name: 'National Consumer Helpline',
    url: 'https://consumerhelpline.gov.in/'
  },

  EJAGRITI: {
    name: 'e-Jagriti',
    url: 'https://e-jagriti.gov.in/'
  }

};

async function request(path, options = {}) {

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

    throw new Error(
      data.message || 'Request failed.'
    );

  }

  return data;

}

// INDIVIDUAL GOVERNMENT GRIEVANCE RECORD

function GrievanceRecord({ item, onUpdated }) {

  const [reference, setReference] = useState(
    item.government_reference || ''
  );

  const [status, setStatus] = useState(
    item.grievance_status === 'Draft'
      ? 'Submitted'
      : item.grievance_status
  );

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const channel = CHANNELS[item.grievance_channel];

  async function copyDraft() {

    try {

      await navigator.clipboard.writeText(
        item.application_text
      );

      setMessage('Application draft copied.');

    } catch {

      setError(
        'Could not copy automatically. Select and copy the draft text.'
      );

    }

  }

  function downloadDraft() {

    const blob = new Blob(
      [item.application_text],
      { type: 'text/plain;charset=utf-8' }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;

    link.download =
      `ParcelRakshak-${item.grievance_channel}-${item.id}.txt`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

  }

  async function saveTracking(event) {

    event.preventDefault();

    setBusy(true);
    setError('');
    setMessage('');

    try {

      const data = await request(
        `/records/${item.id}/tracking`,
        {
          method: 'PATCH',

          body: JSON.stringify({
            governmentReference: reference,
            status
          })
        }
      );

      setMessage(data.message);

      onUpdated(data.grievance);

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

        <h3>{channel.name}</h3>

        <span className="status-pill">
          {item.grievance_status}
        </span>

      </div>

      <p>
        <b>Grievance status:</b> Self-reported by user.
        Not verified by the government portal.
      </p>

      <label>
        Prepared Application

        <textarea
          readOnly
          rows={15}
          value={item.application_text}
        />

      </label>

      <div
        className="form-bottom"
        style={{
          flexWrap: 'wrap',
          justifyContent: 'flex-start'
        }}
      >

        <button
          type="button"
          className="button button-muted"
          onClick={copyDraft}
        >
          Copy Application
        </button>

        <button
          type="button"
          className="button button-primary"
          onClick={downloadDraft}
        >
          Download Draft
        </button>

        <a
          className="button button-muted"
          href={channel.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open Official Portal ↗
        </a>

      </div>

      <h3 style={{ marginTop: '30px' }}>
        Government Reference Tracking
      </h3>

      <p>
        Enter the reference number received after actually
        submitting your grievance on the official portal.
      </p>

      <form onSubmit={saveTracking}>

        <div className="form-grid">

          <label>
            Government Reference Number

            <input
              required
              maxLength={150}
              value={reference}
              onChange={e => setReference(e.target.value)}
              placeholder="Enter official reference number"
            />

          </label>

          <label>
            Current Reported Status

            <select
              value={status}
              onChange={e => setStatus(e.target.value)}
            >

              <option value="Submitted">
                Submitted
              </option>

              <option value="Under Review">
                Under Review
              </option>

              <option value="Resolved">
                Resolved
              </option>

              <option value="Closed">
                Closed
              </option>

            </select>

          </label>

        </div>

        <div className="form-bottom">

          <button
            className="button button-primary"
            disabled={busy}
          >
            {busy ? 'Saving...' : 'Save Tracking Details'}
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

    </article>
  );

}

// MAIN GOVERNMENT GRIEVANCE DASHBOARD

export default function GovernmentGrievance({
  complaints = []
}) {

  const [referenceId, setReferenceId] = useState('');

  const [data, setData] = useState(null);

  const [channel, setChannel] = useState('NCH');

  const [previousActions, setPreviousActions] =
    useState('');

  const [requestedRelief, setRequestedRelief] =
    useState('');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadComplaint(event) {

    event.preventDefault();

    setBusy(true);
    setData(null);
    setError('');
    setMessage('');

    setPreviousActions('');
    setRequestedRelief('');

    try {

      const result = await request(
        `/case/${encodeURIComponent(referenceId.trim())}`
      );

      setData(result);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }

  function updateRecord(record) {

    setData(current => {

      if (!current) return current;

      const records = current.grievances.filter(
        item => item.id !== record.id
      );

      return {
        ...current,
        grievances: [record, ...records]
      };

    });

  }

  async function generateDraft(event) {

    event.preventDefault();

    if (!data?.complaint) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {

      const result = await request('/drafts', {

        method: 'POST',

        body: JSON.stringify({

          referenceId:
            data.complaint.reference_id,

          channel,
          previousActions,
          requestedRelief

        })

      });

      updateRecord(result.grievance);

      setMessage(result.message);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }

  return (
    <section
      className="content-section"
      id="government-grievance"
    >

      <div className="section-heading">

        <div>

          <p className="eyebrow">
            CONSUMER GRIEVANCE ASSISTANCE
          </p>

          <h2>Government Grievance Assistance</h2>

          <p>
            Prepare complaint drafts, review evidence
            availability and record official references.
          </p>

        </div>

      </div>

      <div className="about-content-grid">

        {Object.entries(CHANNELS).map(([key, value]) => (

          <article className="feature-card" key={key}>

            <h3>{value.name}</h3>

            <p>
              {key === 'NCH'
                ? 'Prepare a consumer grievance draft.'
                : 'Prepare information for consumer complaint filing.'}
            </p>

            <a
              href={value.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Visit Official Portal ↗
            </a>

          </article>

        ))}

      </div>

      <form
        className="complaint-form"
        style={{ marginTop: '25px' }}
        onSubmit={loadComplaint}
      >

        <h3>Select Your Complaint</h3>

        <label>

          Complaint Reference Number

          <input

            required

            maxLength={40}

            list="pr-grievance-references"

            value={referenceId}

            disabled={busy}

            onChange={e => {
              setReferenceId(e.target.value);
              setData(null);
              setMessage('');
            }}

            placeholder="Enter ParcelRakshak complaint ID"

          />

          <datalist id="pr-grievance-references">

            {complaints.map(item => (

              <option
                key={item.id}
                value={item.reference_id}
              />

            ))}

          </datalist>

        </label>

        <div className="form-bottom">

          <button
            className="button button-primary"
            disabled={busy}
          >
            {busy ? 'Please wait...' : 'Check Complaint'}
          </button>

        </div>

      </form>

      {data && (

        <>

          <div
            className="complaint-form"
            style={{ marginTop: '20px' }}
          >

            <h3>Escalation Guidance</h3>

            <p>

              <b>Complaint:</b>{' '}
              {data.complaint.reference_id}

            </p>

            <p>

              <b>Company:</b>{' '}
              {data.complaint.company_name}

            </p>

            <p>

              <b>Current Status:</b>{' '}
              {data.complaint.status}

            </p>

            <p>

              <b>Evidence Documents:</b>{' '}
              {data.complaint.evidence_count}

            </p>

            <p>{data.guidance.message}</p>

            <small>
              Internal guidance only. This does not determine
              legal eligibility or confirm government filing.
            </small>

          </div>

          <form

            className="complaint-form"

            style={{ marginTop: '20px' }}

            onSubmit={generateDraft}

          >

            <h3>Prepare Grievance Application</h3>

            <div className="form-grid">

              <label className="full-width">

                Select Grievance Channel

                <select
                  value={channel}
                  onChange={e => setChannel(e.target.value)}
                >

                  <option value="NCH">
                    National Consumer Helpline
                  </option>

                  <option value="EJAGRITI">
                    e-Jagriti
                  </option>

                </select>

              </label>

              <label className="full-width">

                Previous Actions Taken

                <textarea

                  rows={4}

                  maxLength={4000}

                  value={previousActions}

                  onChange={e =>
                    setPreviousActions(e.target.value)
                  }

                  placeholder="Describe actual company contact and previous complaint attempts..."

                />

              </label>

              <label className="full-width">

                Requested Relief

                <textarea

                  required

                  rows={4}

                  minLength={10}

                  maxLength={3000}

                  value={requestedRelief}

                  onChange={e =>
                    setRequestedRelief(e.target.value)
                  }

                  placeholder="Describe the solution you are requesting..."

                />

              </label>

            </div>

            <div className="form-bottom">

              <button

                className="button button-primary"

                disabled={busy}

              >
                {busy
                  ? 'Preparing...'
                  : 'Generate Grievance Draft'}
              </button>

            </div>

          </form>

          <h3 style={{ marginTop: '30px' }}>
            My Government Grievance Records
          </h3>

          {data.grievances.length === 0 ? (

            <div className="empty-state">
              No grievance drafts prepared yet.
            </div>

          ) : (

            data.grievances.map(item => (

              <GrievanceRecord

                key={item.id}

                item={item}

                onUpdated={updateRecord}

              />

            ))

          )}

        </>

      )}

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

      <div className="about-disclaimer">

        <h3>Important Information</h3>

        <p>
          ParcelRakshak is an independent assistance platform.
          Draft generation does not submit a government complaint.
          Review all factual details and official filing requirements
          before submission. Do not include simulated company
          responses as genuine evidence.
        </p>

      </div>

    </section>
  );

}