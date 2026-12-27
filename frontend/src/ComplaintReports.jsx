import { useState } from 'react';

const API = '/api/complaints/reports';

const formatDate = value =>
  value
    ? new Date(value).toLocaleString('en-IN')
    : '—';

const formatSize = value =>
  `${(Number(value || 0) / 1024).toFixed(1)} KB`;

async function request(path, options = {}) {

  const response = await fetch(`${API}${path}`, {

    ...options,

    headers: {

      'Content-Type': 'application/json',

      Authorization:
        `Bearer ${localStorage.getItem('prToken') || ''}`

    }

  });

  if (!response.ok) {

    const data =
      await response.json().catch(() => ({}));

    throw new Error(
      data.message || 'Request failed.'
    );

  }

  return response;

}

// GENERATE REPORT CONTENT

function buildSections(data, reportType) {

  const complaint = data.complaint;

  const complaintDetails = {

    title: 'Complaint Details',

    text: [

      `Complaint ID: ${complaint.reference_id}`,

      `Company: ${complaint.company_name}`,

      `Service: ${complaint.service_type}`,

      `Issue: ${complaint.issue_type}`,

      `Order Reference: ${complaint.order_reference || 'Not provided'}`,

      `Current Status: ${complaint.status}`,

      `Created: ${formatDate(complaint.created_at)}`,

      `Updated: ${formatDate(complaint.updated_at)}`,

      '',

      'Complaint Description:',

      complaint.description

    ].join('\n')

  };

  const history = {

    title: 'Complaint Activity History',

    text: data.history.length

      ? data.history.map((item, index) =>

          [

            `${index + 1}. ${item.event_type}`,

            item.message,

            `Status: ${item.status || '—'}`,

            `Date: ${formatDate(item.created_at)}`

          ].join('\n')

        ).join('\n\n') +

        (
          data.historyTruncated
            ? '\n\nReport limited to the first 500 events.'
            : ''
        )

      : 'No complaint activity recorded.'

  };

  const responses = {

    title: 'Approved Company Responses',

    text: data.responses.length

      ? data.responses.map((item, index) =>

          [

            `${index + 1}. ${item.company_name}`,

            item.is_test
              ? 'TEST RESPONSE — Not a genuine company communication.'
              : 'Company Response',

            `Response Type: ${item.response_type}`,

            `Review Status: ${item.review_status}`,

            '',

            item.response_message,

            '',

            `Resolution: ${item.resolution_details || 'Not provided'}`,

            `Reviewed: ${formatDate(item.reviewed_at)}`

          ].join('\n')

        ).join('\n\n') +

        (
          data.responsesTruncated
            ? '\n\nReport limited to the first 200 responses.'
            : ''
        )

      : 'No approved company responses available.'

  };

  const evidence = {

    title: 'Evidence Attachment Index',

    text: data.evidence.length

      ? data.evidence.map((item, index) =>

          [

            `${index + 1}. ${item.file_name}`,

            `Evidence ID: ${item.id}`,

            `File Type: ${item.file_type}`,

            `File Size: ${formatSize(item.file_size)}`,

            `Verification Status: ${item.verification_status}`,

            `Uploaded: ${formatDate(item.created_at)}`

          ].join('\n')

        ).join('\n\n')

      : 'No evidence documents uploaded.'

  };

  switch (reportType) {

    case 'history':
      return [complaintDetails, history];

    case 'responses':
      return [complaintDetails, responses];

    case 'evidence':
      return [complaintDetails, evidence];

    case 'complete':
      return [
        complaintDetails,
        history,
        responses,
        evidence
      ];

    default: {

      const grievance = data.grievances.find(

        item =>
          `grievance-${item.id}` === reportType

      );

      return grievance

        ? [{
            title: 'Government Grievance Preparation Draft',
            text: grievance.application_text
          }]

        : [complaintDetails];

    }

  }

}

// PROFESSIONAL PRINTABLE PDF REPORT

function openPrintableReport(data, reportType) {

  const popup = window.open('', '_blank');

  if (!popup) {

    throw new Error(
      'Allow browser pop-ups to open the PDF preview.'
    );

  }

  popup.opener = null;

  const doc = popup.document;

  doc.title =
    `ParcelRakshak-${data.complaint.reference_id}`;

  const style = doc.createElement('style');

  style.textContent = `

    @page {
      size: A4;
      margin: 18mm;
    }

    body {
      font-family: "Nirmala UI", "Mangal", Arial, sans-serif;
      color: #183149;
      font-size: 12px;
      line-height: 1.7;
      max-width: 800px;
      margin: 30px auto;
      padding: 20px;
    }

    .report-header {
      border-bottom: 3px solid #128765;
      padding-bottom: 18px;
    }

    h1 {
      margin: 0;
      color: #128765;
      font-size: 30px;
    }

    h2 {
      font-size: 18px;
      color: #17334c;
      break-after: avoid;
    }

    h3 {
      margin-top: 28px;
      padding: 10px;
      border-left: 4px solid #128765;
      background: #edf7f4;
      break-after: avoid;
    }

    .report-text {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .report-footer {
      margin-top: 30px;
      padding-top: 15px;
      border-top: 1px solid #dce6eb;
      color: #677987;
      font-size: 11px;
    }

    button {
      padding: 12px 20px;
      background: #128765;
      color: white;
      border: none;
      border-radius: 8px;
      cursor: pointer;
    }

    @media print {

      .print-button {
        display: none;
      }

      body {
        margin: 0;
        padding: 0;
        max-width: none;
      }

    }

  `;

  doc.head.appendChild(style);

  function append(parent, tag, text, className) {

    const element = doc.createElement(tag);

    element.textContent = text;

    if (className) {
      element.className = className;
    }

    parent.appendChild(element);

    return element;

  }

  const header = append(
    doc.body,
    'div',
    '',
    'report-header'
  );

  append(header, 'h1', 'ParcelRakshak');

  append(
    header,
    'h2',
    reportType.startsWith('grievance-')
      ? 'Government Grievance Preparation Draft'
      : 'Consumer Complaint Report'
  );

  append(
    header,
    'p',
    `Reference: ${data.complaint.reference_id}`
  );

  append(
    header,
    'p',
    `Generated: ${formatDate(new Date())}`
  );

  const printButton = append(
    doc.body,
    'button',
    'Print / Save as PDF',
    'print-button'
  );

  printButton.style.marginTop = '20px';

  printButton.onclick = () => popup.print();

  const sections = buildSections(data, reportType);

  sections.forEach(section => {

    append(
      doc.body,
      'h3',
      section.title
    );

    append(
      doc.body,
      'div',
      section.text,
      'report-text'
    );

  });

  append(

    doc.body,

    'div',

    'ParcelRakshak is an independent consumer assistance platform. This report is not a government-issued document. Review all details, distinguish test records from actual communications, and verify filing requirements before sharing.',

    'report-footer'

  );

  popup.focus();

}

// MAIN REPORTS DASHBOARD

export default function ComplaintReports({
  complaints = []
}) {

  const [referenceId, setReferenceId] = useState('');

  const [data, setData] = useState(null);

  const [reportType, setReportType] =
    useState('complete');

  const [selectedFiles, setSelectedFiles] =
    useState([]);

  const [busy, setBusy] = useState(false);

  const [message, setMessage] = useState('');

  const [error, setError] = useState('');

  async function loadReport(event) {

    event.preventDefault();

    setBusy(true);
    setData(null);
    setSelectedFiles([]);
    setReportType('complete');
    setError('');
    setMessage('');

    try {

      const response = await request(

        `/case/${encodeURIComponent(referenceId.trim())}`

      );

      setData(await response.json());

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }

  function toggleFile(id) {

    const fileId = String(id);

    setSelectedFiles(current =>

      current.includes(fileId)

        ? current.filter(value => value !== fileId)

        : current.length < 5
          ? [...current, fileId]
          : current

    );

  }

  function printReport() {

    try {

      setError('');

      openPrintableReport(data, reportType);

    } catch (err) {

      setError(err.message);

    }

  }

  async function downloadPackage() {

    setBusy(true);
    setError('');
    setMessage('');

    try {

      const response = await request(

        `/case/${encodeURIComponent(data.complaint.reference_id)}/package`,

        {

          method: 'POST',

          body: JSON.stringify({
            evidenceIds: selectedFiles
          })

        }

      );

      if (
        !response.headers
          .get('content-type')
          ?.includes('application/zip')
      ) {

        throw new Error(
          'Invalid evidence package response.'
        );

      }

      const blob = await response.blob();

      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');

      link.href = url;

      link.download =
        `ParcelRakshak-${data.complaint.reference_id}-Evidence.zip`;

      document.body.appendChild(link);

      link.click();

      link.remove();

      setTimeout(
        () => URL.revokeObjectURL(url),
        1000
      );

      setMessage('Evidence package prepared successfully.');

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }

  return (
    <section
      className="content-section"
      id="complaint-reports"
    >

      <div className="section-heading">

        <div>

          <p className="eyebrow">
            DOCUMENT & REPORT MANAGEMENT
          </p>

          <h2>Complaint Reports & Documents</h2>

          <p>
            Prepare PDF reports and download selected
            supporting evidence.
          </p>

        </div>

      </div>

      <form
        className="complaint-form"
        onSubmit={loadReport}
      >

        <label>

          Complaint Reference Number

          <input

            required

            list="pr-report-references"

            maxLength={40}

            value={referenceId}

            disabled={busy}

            onChange={e => {

              setReferenceId(e.target.value);

              setData(null);

              setError('');
              setMessage('');

            }}

            placeholder="Enter complaint reference number"

          />

          <datalist id="pr-report-references">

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
            {busy ? 'Loading...' : 'Load Complaint Reports'}
          </button>

        </div>

      </form>

      {data && (

        <>

          <div

            className="about-content-grid"

            style={{ marginTop: '20px' }}

          >

            <article className="feature-card">

              <h3>History Events</h3>

              <h2>
                {data.history.length}
                {data.historyTruncated ? '+' : ''}
              </h2>

            </article>

            <article className="feature-card">

              <h3>Approved Responses</h3>

              <h2>
                {data.responses.length}
                {data.responsesTruncated ? '+' : ''}
              </h2>

            </article>

            <article className="feature-card">

              <h3>Evidence Documents</h3>

              <h2>{data.evidence.length}</h2>

            </article>

          </div>

          <div

            className="complaint-form"

            style={{ marginTop: '25px' }}

          >

            <h3>Generate PDF Report</h3>

            <p>
              Complaint: {data.complaint.reference_id}
            </p>

            <label>

              Select Report Type

              <select

                value={reportType}

                onChange={e => setReportType(e.target.value)}

              >

                <option value="complaint">
                  Complaint Details Report
                </option>

                <option value="complete">
                  Complete Complaint Report
                </option>

                <option value="history">
                  Complaint History Report
                </option>

                <option value="responses">
                  Company Response Report
                </option>

                <option value="evidence">
                  Evidence Attachment Index
                </option>

                {data.grievances.map(item => (

                  <option

                    key={item.id}

                    value={`grievance-${item.id}`}

                  >

                    {item.grievance_channel === 'NCH'

                      ? 'National Consumer Helpline Application'

                      : 'e-Jagriti Application Draft'}

                  </option>

                ))}

              </select>

            </label>

            <div className="form-bottom">

              <button

                type="button"

                className="button button-primary"

                onClick={printReport}

              >
                Generate PDF Report
              </button>

            </div>

          </div>

          <div

            className="complaint-form"

            style={{ marginTop: '25px' }}

          >

            <h3>Evidence Compilation</h3>

            <p>
              Select the documents you want to include
              in your downloadable evidence package.
            </p>

            {data.evidence.length === 0 ? (

              <div className="empty-state">
                No evidence documents available.
              </div>

            ) : (

              data.evidence.map(item => (

                <article

                  key={item.id}

                  className="feature-card"

                  style={{ marginTop: '12px' }}

                >

                  <label style={{

                    display: 'flex',

                    flexDirection: 'row',

                    alignItems: 'center',

                    gap: '10px'

                  }}>

                    <input

                      type="checkbox"

                      style={{ width: 'auto' }}

                      checked={selectedFiles.includes(
                        String(item.id)
                      )}

                      disabled={
                        busy ||
                        (
                          selectedFiles.length >= 5 &&
                          !selectedFiles.includes(
                            String(item.id)
                          )
                        )
                      }

                      onChange={() => toggleFile(item.id)}

                    />

                    {item.file_name}

                  </label>

                  <p>{formatSize(item.file_size)}</p>

                  <p>

                    Verification Status:{' '}

                    <strong>
                      {item.verification_status}
                    </strong>

                  </p>

                </article>

              ))

            )}

            <p>
              {selectedFiles.length} / 5 documents selected
            </p>

            <div className="form-bottom">

              <button

                type="button"

                className="button button-primary"

                disabled={
                  busy || selectedFiles.length === 0
                }

                onClick={downloadPackage}

              >

                {busy

                  ? 'Preparing ZIP...'

                  : 'Download Evidence ZIP'}

              </button>

            </div>

          </div>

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

    </section>
  );

}