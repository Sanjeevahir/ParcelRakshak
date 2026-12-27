import { useState } from 'react';

const API = '/api/complaints/analytics';

const reportGroups = {

  complaints: [
    'Complaint Summary',
    'Complaint Status',
    'Complaint by Service',
    'Complaint by Company',
    'Monthly Complaints'
  ],

  performance: [
    'Performance Summary',
    'Company Performance'
  ],

  reliability: [
    'Service Summary',
    'Issue Frequency',
    'Monthly Service Trends'
  ]

};

const endpoints = {

  complaints: '/overview',

  performance: '/company-performance',

  reliability: '/service-reliability'

};

const serviceNames = {

  ecommerce: 'E-commerce',

  courier: 'Courier Service',

  india_post: 'India Post'

};

const rate = value =>
  value == null ? 'N/A' : `${Number(value).toFixed(1)}%`;

const number = value =>
  value == null ? null : Number(value);

const serviceName = value =>
  serviceNames[value] || value;

function table(name, headers, rows) {

  return {
    name,
    headers,
    rows
  };

}

// FETCH EXISTING ADMIN ANALYTICS

async function fetchAnalytics(group, days) {

  const response = await fetch(

    `${API}${endpoints[group]}?days=${days}`,

    {

      headers: {

        Authorization:
          `Bearer ${localStorage.getItem('prToken') || ''}`

      },

      cache: 'no-store'

    }

  );

  const data = await response.json()
    .catch(() => ({}));

  if (!response.ok) {

    throw new Error(

      data.message || 'Could not load analytics.'

    );

  }

  return data;

}

// COMPLAINT ANALYTICS WORKSHEETS

function complaintSheets(data) {

  const s = data.summary;

  return [

    table(

      'Complaint Summary',

      ['Metric', 'Value'],

      [

        ['Total Complaints', s.total],

        ['Resolved Complaints', s.resolved],

        ['Open Complaints', s.open],

        ['Closed Complaints', s.closed],

        ['Rejected Complaints', s.rejected],

        ['Resolution Rate', rate(s.resolution_rate)],

        ['Escalated Test Assignments', s.escalated],

        ['Overdue Test Assignments', s.overdue],

        [
          'Average First Resolution Hours',
          number(s.average_resolution_hours)
        ],

        [
          'Recorded Resolution Sample Size',
          s.resolution_sample_size
        ]

      ]

    ),

    table(

      'Complaint Status',

      ['Status', 'Total Complaints'],

      data.statusDistribution.map(item => [

        item.status,

        item.total

      ])

    ),

    table(

      'Complaint by Service',

      [
        'Service Category',
        'Total Complaints',
        'Resolved'
      ],

      data.serviceDistribution.map(item => [

        serviceName(item.service_type),

        item.total,

        item.resolved

      ])

    ),

    table(

      'Complaint by Company',

      [
        'Company Name',
        'Total Complaints',
        'Resolved',
        'Open'
      ],

      data.companyDistribution.map(item => [

        item.company_name,

        item.total,

        item.resolved,

        item.open

      ])

    ),

    table(

      'Monthly Complaints',

      [
        'Registration Month',
        'Total Complaints',
        'Currently Resolved'
      ],

      data.monthlyTrends.map(item => [

        item.month,

        item.total,

        item.resolved

      ])

    )

  ];

}

// COMPANY PERFORMANCE WORKSHEETS

function performanceSheets(data) {

  const s = data.summary;

  return [

    table(

      'Performance Summary',

      ['Metric', 'Value'],

      [

        ['Listed Test Companies', data.totalCompanies],

        ['Assigned Complaints', s.assigned],

        ['Responded Assignments', s.responded],

        ['Resolved Assignments', s.resolved],

        ['Escalated Assignments', s.escalated],

        ['Overdue Assignments', s.currently_overdue],

        ['Response Rate', rate(s.response_rate)],

        ['Resolution Rate', rate(s.resolution_rate)],

        [
          'Average First Response Hours',
          number(s.average_response_hours)
        ],

        ['Assessed Deadlines', s.assessed_deadlines],

        ['On-Time Responses', s.on_time],

        ['Missed First Deadlines', s.missed_deadlines],

        ['Deadline Compliance', rate(s.deadline_compliance)],

        ['Approved Responses', s.approved],

        ['Rejected Responses', s.rejected],

        ['Pending Responses', s.pending],

        ['Approval Rate', rate(s.approval_rate)]

      ]

    ),

    table(

      'Company Performance',

      [

        'Company Name',

        'Service Category',

        'Account Status',

        'Assigned',

        'Responded',

        'Resolved',

        'Escalated',

        'Overdue',

        'Response Rate (%)',

        'Resolution Rate (%)',

        'Average Response Hours',

        'Assessed Deadlines',

        'On-Time Responses',

        'Missed Deadlines',

        'Deadline Compliance (%)',

        'Approved Responses',

        'Rejected Responses',

        'Pending Responses',

        'Approval Rate (%)'

      ],

      data.companies.map(item => [

        item.company_name,

        serviceName(item.service_type),

        item.is_active ? 'Active' : 'Inactive',

        item.assigned,

        item.responded,

        item.resolved,

        item.escalated,

        item.currently_overdue,

        number(item.response_rate),

        number(item.resolution_rate),

        number(item.average_response_hours),

        item.assessed_deadlines,

        item.on_time,

        item.missed_deadlines,

        number(item.deadline_compliance),

        item.approved,

        item.rejected,

        item.pending,

        number(item.approval_rate)

      ])

    )

  ];

}

// SERVICE RELIABILITY WORKSHEETS

function reliabilitySheets(data) {

  return [

    table(

      'Service Summary',

      [

        'Service Category',

        'Total Complaints',

        'Resolved',

        'Open',

        'Closed',

        'Rejected',

        'Delivery Delayed',

        'Parcel Lost',

        'Parcel Damaged',

        'Wrong Delivery',

        'False Delivery Attempt',

        'Agent Behaviour',

        'Resolution Rate (%)'

      ],

      data.services.map(item => [

        serviceName(item.service_type),

        item.total,

        item.resolved,

        item.open,

        item.closed,

        item.rejected,

        item.delayed,

        item.lost,

        item.damaged,

        item.wrong_delivery,

        item.false_attempt,

        item.agent_behaviour,

        number(item.resolution_rate)

      ])

    ),

    table(

      'Issue Frequency',

      [

        'Service Category',

        'Issue Category',

        'Total Complaints'

      ],

      data.issueFrequency.map(item => [

        serviceName(item.service_type),

        item.issue_category,

        item.total

      ])

    ),

    table(

      'Monthly Service Trends',

      [

        'Service Category',

        'Registration Month',

        'Total Complaints',

        'Currently Resolved'

      ],

      data.monthlyTrends.map(item => [

        serviceName(item.service_type),

        item.month,

        item.total,

        item.resolved

      ])

    )

  ];

}

const sheetBuilders = {

  complaints: complaintSheets,

  performance: performanceSheets,

  reliability: reliabilitySheets

};

// NORMALIZE CELL VALUES

function safeValue(value) {

  if (value == null) return null;

  if (typeof value === 'number') {

    return Number.isFinite(value)
      ? value
      : null;

  }

  return String(value).replace(

    /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,

    ''

  );

}

// BROWSER FILE DOWNLOAD

function saveFile(blob, filename) {

  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');

  link.href = url;

  link.download = filename;

  document.body.appendChild(link);

  link.click();

  link.remove();

  setTimeout(
    () => URL.revokeObjectURL(url),
    10000
  );

}

// CSV EXPORT WITH FORMULA-INJECTION GUARD

function csvCell(value) {

  let text = String(safeValue(value) ?? '');

  if (

    typeof value !== 'number' &&

    (
      /^[\s\uFEFF]*[=+\-@]/.test(text) ||

      /^[\t\r\n]/.test(text)
    )

  ) {

    text = "'" + text;

  }

  return `"${text.replace(/"/g, '""')}"`;

}

function downloadCSV(sheet, days) {

  const csv = [

    sheet.headers,

    ...sheet.rows

  ].map(row =>

    row.map(csvCell).join(',')

  ).join('\r\n');

  const filename =

    `ParcelRakshak-${sheet.name.replace(/\s+/g, '-')}-${days}Days.csv`;

  const blob = new Blob(

    ['\uFEFF', csv],

    { type: 'text/csv;charset=utf-8;' }

  );

  saveFile(blob, filename);

}

// PROFESSIONAL EXCEL SHEET FORMATTING

function addFormattedSheet(workbook, data, days) {

  const sheet = workbook.addWorksheet(data.name);

  const columnCount = data.headers.length;

  sheet.mergeCells(1, 1, 1, columnCount);

  const title = sheet.getCell('A1');

  title.value = `ParcelRakshak | ${data.name}`;

  title.font = {

    name: 'Calibri',

    size: 18,

    bold: true,

    color: { argb: 'FFFFFFFF' }

  };

  title.fill = {

    type: 'pattern',

    pattern: 'solid',

    fgColor: { argb: 'FF173F5B' }

  };

  title.alignment = {

    vertical: 'middle',

    horizontal: 'left'

  };

  sheet.getRow(1).height = 36;

  sheet.mergeCells(2, 1, 2, columnCount);

  sheet.getCell('A2').value =

    `Last ${days} days | Generated: ${new Date().toLocaleString('en-IN')}`;

  sheet.getCell('A2').font = {

    color: { argb: 'FF536477' },

    italic: true

  };

  sheet.getRow(2).height = 24;

  const header = sheet.getRow(3);

  header.values = data.headers.map(safeValue);

  header.height = 27;

  header.eachCell(cell => {

    cell.font = {

      bold: true,

      color: { argb: 'FFFFFFFF' }

    };

    cell.fill = {

      type: 'pattern',

      pattern: 'solid',

      fgColor: { argb: 'FF128765' }

    };

    cell.alignment = {

      vertical: 'middle',

      wrapText: true

    };

  });

  data.rows.forEach((values, index) => {

    const row = sheet.addRow(

      values.map(safeValue)

    );

    row.height = 23;

    row.eachCell({ includeEmpty: true }, cell => {

      cell.font = {

        name: 'Calibri',

        size: 11,

        color: { argb: 'FF183149' }

      };

      cell.alignment = {

        vertical: 'middle'

      };

      cell.fill = {

        type: 'pattern',

        pattern: 'solid',

        fgColor: {

          argb:

            index % 2 === 0

              ? 'FFF0F7F5'

              : 'FFFFFFFF'

        }

      };

      cell.border = {

        bottom: {

          style: 'thin',

          color: { argb: 'FFE2E8ED' }

        }

      };

    });

  });

  data.headers.forEach((label, index) => {

    const maximumLength = Math.max(

      label.length,

      ...data.rows.map(row =>

        String(row[index] ?? '').length

      )

    );

    sheet.getColumn(index + 1).width =

      Math.min(

        48,

        Math.max(16, maximumLength + 4)

      );

  });

  sheet.views = [

    {

      state: 'frozen',

      ySplit: 3

    }

  ];

  sheet.autoFilter = {

    from: {

      row: 3,

      column: 1

    },

    to: {

      row: Math.max(3, sheet.rowCount),

      column: columnCount

    }

  };

  sheet.properties.tabColor = {

    argb: 'FF128765'

  };

}

// DOWNLOAD COMPLETE XLSX WORKBOOK

async function downloadExcel(sheets, days, reportType) {

  const excelModule = await import('exceljs');

  const ExcelJS = excelModule.default || excelModule;

  const workbook = new ExcelJS.Workbook();

  workbook.creator = 'ParcelRakshak';

  workbook.created = new Date();

  workbook.title = 'ParcelRakshak Analytics Report';

  const information = table(

    'Report Information',

    ['Field', 'Details'],

    [

      ['Project', 'ParcelRakshak'],

      ['Report Type', reportType],

      ['Date Range', `Last ${days} Days`],

      ['Generated At', new Date().toISOString()],

      ['Prepared For', 'Official Admin'],

      [
        'Complaint Data',
        'Complaints registered in the selected period'
      ],

      [
        'Company Performance',
        'Internal test company assignment statistics'
      ],

      [
        'Company List Limit',
        'Provider complaint report: top 10. Performance: up to 200 companies.'
      ],

      [
        'Service Indicators',
        'Complaint-based statistics, not verified delivery failure rates'
      ],

      [
        'Data Source',
        'ParcelRakshak PostgreSQL database'
      ]

    ]

  );

  addFormattedSheet(workbook, information, days);

  sheets.forEach(sheet => {

    addFormattedSheet(workbook, sheet, days);

  });

  const buffer = await workbook.xlsx.writeBuffer();

  const blob = new Blob(

    [buffer],

    {

      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

    }

  );

  saveFile(

    blob,

    `ParcelRakshak-Analytics-${reportType}-${days}Days.xlsx`

  );

}

// MAIN ANALYTICS EXPORT DASHBOARD

export default function AnalyticsExport() {

  const [reportType, setReportType] =
    useState('all');

  const [days, setDays] = useState(90);

  const [csvSheet, setCsvSheet] =
    useState('Complaint Summary');

  const [busy, setBusy] = useState(false);

  const [message, setMessage] = useState('');

  const [error, setError] = useState('');

  const groups = reportType === 'all'

    ? Object.keys(reportGroups)

    : [reportType];

  const availableSheets = groups.flatMap(

    group => reportGroups[group]

  );

  function changeReportType(value) {

    setReportType(value);

    const sheets = value === 'all'

      ? Object.values(reportGroups).flat()

      : reportGroups[value];

    setCsvSheet(sheets[0]);

    setMessage('');

    setError('');

  }

  async function exportReport(format) {

    setBusy(true);

    setMessage('');

    setError('');

    try {

      const selectedGroups = format === 'csv'

        ? groups.filter(

            group =>
              reportGroups[group].includes(csvSheet)

          )

        : groups;

      const results = await Promise.all(

        selectedGroups.map(async group => {

          const data = await fetchAnalytics(
            group,
            days
          );

          return sheetBuilders[group](data);

        })

      );

      const sheets = results.flat();

      if (format === 'excel') {

        await downloadExcel(

          sheets,

          days,

          reportType

        );

        setMessage(

          'Excel workbook prepared. Check browser downloads.'

        );

      } else {

        const sheet = sheets.find(

          item => item.name === csvSheet

        );

        if (!sheet) {

          throw new Error('Select a valid CSV dataset.');

        }

        downloadCSV(sheet, days);

        setMessage(

          'CSV report prepared. Check browser downloads.'

        );

      }

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }

  return (

    <section

      className="content-section"

      id="analytics-export"

    >

      <div className="section-heading">

        <div>

          <p className="eyebrow">

            PROFESSIONAL REPORT EXPORT

          </p>

          <h2>Analytics Reports & Export</h2>

          <p>

            Download complaint statistics, company
            performance and service analysis reports.

          </p>

        </div>

      </div>

      <div className="complaint-form">

        <h3>Report Configuration</h3>

        <div className="form-grid">

          <label>

            Select Report Type

            <select

              value={reportType}

              disabled={busy}

              onChange={e =>

                changeReportType(e.target.value)

              }

            >

              <option value="all">

                Complete Analytics Report

              </option>

              <option value="complaints">

                Complaint Analytics

              </option>

              <option value="performance">

                Company Performance

              </option>

              <option value="reliability">

                Service Reliability

              </option>

            </select>

          </label>

          <label>

            Report Date Range

            <select

              value={days}

              disabled={busy}

              onChange={e =>

                setDays(Number(e.target.value))

              }

            >

              <option value={7}>Last 7 Days</option>

              <option value={30}>Last 30 Days</option>

              <option value={90}>Last 90 Days</option>

              <option value={180}>Last 180 Days</option>

              <option value={365}>Last 365 Days</option>

            </select>

          </label>

        </div>

      </div>

      <div

        className="about-content-grid"

        style={{

          gridTemplateColumns:
            'repeat(auto-fit, minmax(240px, 1fr))',

          marginTop: '25px'

        }}

      >

        <article className="feature-card">

          <p className="eyebrow">

            XLSX REPORT

          </p>

          <h3>Professional Excel Workbook</h3>

          <p>

            Includes a report information sheet and

            {' '}{availableSheets.length}

            {' '}analytics worksheets.

          </p>

          <button

            type="button"

            className="button button-primary"

            style={{ marginTop: '20px' }}

            disabled={busy}

            onClick={() => exportReport('excel')}

          >

            {busy

              ? 'Preparing Report...'

              : 'Download Excel Report'}

          </button>

        </article>

        <article className="feature-card">

          <p className="eyebrow">

            CSV REPORT

          </p>

          <h3>Download CSV Dataset</h3>

          <label style={{

            display: 'grid',

            gap: '8px'

          }}>

            Select Dataset

            <select

              value={csvSheet}

              disabled={busy}

              onChange={e =>

                setCsvSheet(e.target.value)

              }

              style={{

                padding: '12px',

                border: '1px solid #dce6eb',

                borderRadius: '8px',

                width: '100%'

              }}

            >

              {availableSheets.map(item => (

                <option

                  key={item}

                  value={item}

                >

                  {item}

                </option>

              ))}

            </select>

          </label>

          <button

            type="button"

            className="button button-muted"

            style={{ marginTop: '20px' }}

            disabled={busy}

            onClick={() => exportReport('csv')}

          >

            {busy

              ? 'Preparing Report...'

              : 'Download CSV Report'}

          </button>

        </article>

      </div>

      <div

        className="complaint-form"

        style={{ marginTop: '25px' }}

      >

        <h3>Included Analytics Worksheets</h3>

        <ul style={{

          lineHeight: '2',

          paddingLeft: '20px'

        }}>

          {availableSheets.map(item => (

            <li key={item}>{item}</li>

          ))}

        </ul>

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

      <div className="about-disclaimer">

        <h3>Report Privacy</h3>

        <p>

          Reports contain aggregate analytics only.
          Consumer passwords, personal contact information,
          and private evidence files are not included.
          Test company statistics are not verified real-world ratings.

        </p>

      </div>

    </section>

  );

}