import { useEffect, useState } from 'react';

const API = '/api/complaints/analytics/overview';

const serviceNames = {
  ecommerce: 'E-commerce',
  courier: 'Courier Service',
  india_post: 'India Post'
};

const statusColors = {
  Registered: '#64748b',
  'Under Review': '#2563eb',
  'In Progress': '#0891b2',
  'Company Contacted': '#7c3aed',
  Resolved: '#128765',
  Rejected: '#c62828',
  Closed: '#475569'
};

const colors = [
  '#128765',
  '#2563eb',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#64748b'
];

// SUMMARY STATISTICS CARD

function StatCard({ title, value, color, description }) {

  return (
    <article className="feature-card">

      <h3>{title}</h3>

      <h2 style={{
        fontSize: '28px',
        color: color || '#17334c',
        margin: '15px 0'
      }}>
        {value}
      </h2>

      {description && (
        <p>{description}</p>
      )}

    </article>
  );
}

// COMPLAINT DISTRIBUTION CHART

function BarChart({ rows, labelKey, total }) {

  if (!rows.length) {
    return (
      <div className="empty-state">
        No data available for this period.
      </div>
    );
  }

  return (
    <div style={{
      display: 'grid',
      gap: '22px',
      marginTop: '20px'
    }}>

      {rows.map((item, index) => {

        const count = Number(item.total || 0);

        const percentage =
          total > 0
            ? (count / total) * 100
            : 0;

        const label =
          serviceNames[item[labelKey]] ||
          item[labelKey];

        return (
          <div key={item[labelKey]}>

            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '10px',
              marginBottom: '8px'
            }}>

              <strong>{label}</strong>

              <span>
                {count} ({percentage.toFixed(1)}%)
              </span>

            </div>

            <div
              role="meter"
              aria-label={label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percentage}
              style={{
                height: '16px',
                borderRadius: '10px',
                background: '#edf2f5',
                overflow: 'hidden'
              }}
            >

              <div style={{
                width:
                  `${Math.min(percentage, 100)}%`,

                height: '100%',

                background:
                  statusColors[item[labelKey]] ||
                  colors[index % colors.length],

                borderRadius: '10px'
              }}/>

            </div>

          </div>
        );

      })}

    </div>
  );
}

// MONTHLY COMPLAINT TREND CHART

function MonthlyChart({ rows }) {

  if (!rows.length) {
    return (
      <div className="empty-state">
        No monthly data available.
      </div>
    );
  }

  const maxValue = Math.max(
    1,
    ...rows.map(item => Number(item.total || 0))
  );

  return (
    <div style={{
      marginTop: '25px',
      overflowX: 'auto'
    }}>

      <div style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-around',
        gap: '18px',
        minWidth: `${Math.max(rows.length * 85, 280)}px`,
        height: '270px',
        borderBottom: '1px solid #dce6eb',
        padding: '15px'
      }}>

        {rows.map(item => (

          <div
            key={item.month}
            style={{
              textAlign: 'center',
              minWidth: '55px'
            }}
          >

            <div style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              gap: '5px',
              height: '215px'
            }}>

              {[
                {
                  value: Number(item.total),
                  color: '#173f5b',
                  label: 'Complaints'
                },
                {
                  value: Number(item.resolved),
                  color: '#128765',
                  label: 'Currently resolved'
                }
              ].map(bar => (

                <div
                  key={bar.label}
                  title={`${bar.label}: ${bar.value}`}
                  style={{
                    width: '23px',
                    height:
                      `${bar.value / maxValue * 180}px`,
                    background: bar.color,
                    borderRadius: '5px 5px 0 0',
                    position: 'relative'
                  }}
                >

                  <span style={{
                    position: 'absolute',
                    top: '-20px',
                    left: '0',
                    right: '0',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    color: '#17334c'
                  }}>
                    {bar.value}
                  </span>

                </div>

              ))}

            </div>

            <small style={{
              display: 'block',
              marginTop: '10px'
            }}>
              {item.month}
            </small>

          </div>

        ))}

      </div>

      <div style={{
        display: 'flex',
        gap: '20px',
        justifyContent: 'center',
        flexWrap: 'wrap',
        marginTop: '20px'
      }}>

        <span style={{ color: '#173f5b' }}>
          ■ Total Complaints
        </span>

        <span style={{ color: '#128765' }}>
          ■ Currently Resolved
        </span>

      </div>

    </div>
  );
}

// COMPANY-WISE STATISTICS

function CompanyTable({ companies }) {

  if (!companies.length) {
    return (
      <div className="empty-state">
        No company statistics available.
      </div>
    );
  }

  return (
    <div style={{
      overflowX: 'auto',
      marginTop: '20px'
    }}>

      <table style={{
        width: '100%',
        borderCollapse: 'collapse',
        minWidth: '620px'
      }}>

        <thead>

          <tr style={{
            background: '#edf7f4',
            color: '#17334c',
            textAlign: 'left'
          }}>

            {[
              'Company',
              'Total',
              'Resolved',
              'Open',
              'Resolution Rate'
            ].map(label => (

              <th
                key={label}
                style={{ padding: '15px' }}
              >
                {label}
              </th>

            ))}

          </tr>

        </thead>

        <tbody>

          {companies.map(item => {

            const rate = item.total > 0
              ? (item.resolved / item.total) * 100
              : 0;

            return (

              <tr
                key={item.company_name}
                style={{
                  borderBottom: '1px solid #e4ecef'
                }}
              >

                <td style={{
                  padding: '15px',
                  textTransform: 'capitalize'
                }}>
                  <strong>{item.company_name}</strong>
                </td>

                <td style={{ padding: '15px' }}>
                  {item.total}
                </td>

                <td style={{
                  padding: '15px',
                  color: '#128765'
                }}>
                  {item.resolved}
                </td>

                <td style={{
                  padding: '15px',
                  color: '#b27b15'
                }}>
                  {item.open}
                </td>

                <td style={{ padding: '15px' }}>
                  {rate.toFixed(1)}%
                </td>

              </tr>

            );

          })}

        </tbody>

      </table>

      <small>
        Top 10 provider names by complaint volume.
        Statistics reflect ParcelRakshak records,
        not independently verified company reliability.
      </small>

    </div>
  );
}

// MAIN ADMIN ANALYTICS DASHBOARD

export default function AnalyticsDashboard() {

  const [days, setDays] = useState(90);
  const [revision, setRevision] = useState(0);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {

    const controller = new AbortController();

    async function loadAnalytics() {

      setLoading(true);
      setError('');
      setData(null);

      try {

        const response = await fetch(
          `${API}?days=${days}`,
          {
            signal: controller.signal,

            headers: {
              Authorization:
                `Bearer ${localStorage.getItem('prToken') || ''}`
            }
          }
        );

        const result = await response.json()
          .catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            result.message || 'Could not load analytics.'
          );
        }

        if (!controller.signal.aborted) {
          setData(result);
        }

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

    loadAnalytics();

    return () => controller.abort();

  }, [days, revision]);

  const stats = data?.summary;

  const averageTime =
    stats?.average_resolution_hours == null
      ? 'N/A'
      : `${(Number(stats.average_resolution_hours) / 24).toFixed(2)} days`;

  return (

    <section
      className="content-section"
      id="admin-analytics"
    >

      <div className="section-heading">

        <div>

          <p className="eyebrow">
            DATA ANALYTICS & PERFORMANCE
          </p>

          <h2>Advanced Analytics Dashboard</h2>

          <p>
            Analyze complaint trends, resolution statistics
            and internal test assignment performance.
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

      <div className="complaint-form">

        <label>

          Analytics Date Range

          <select
            value={days}
            onChange={e =>
              setDays(Number(e.target.value))
            }
          >

            <option value={7}>
              Last 7 Days
            </option>

            <option value={30}>
              Last 30 Days
            </option>

            <option value={90}>
              Last 90 Days
            </option>

            <option value={180}>
              Last 180 Days
            </option>

            <option value={365}>
              Last 365 Days
            </option>

          </select>

        </label>

      </div>

      {error && (
        <div className="alert error-alert">
          {error}
        </div>
      )}

      {loading && (
        <div className="empty-state">
          Loading analytics...
        </div>
      )}

      {data && !loading && (
        <>

          <div
            className="about-content-grid"
            style={{
              gridTemplateColumns:
                'repeat(auto-fit, minmax(190px, 1fr))',
              marginTop: '25px'
            }}
          >

            <StatCard
              title="Total Complaints"
              value={stats.total}
            />

            <StatCard
              title="Resolved Complaints"
              value={stats.resolved}
              color="#128765"
            />

            <StatCard
              title="Open Complaints"
              value={stats.open}
              color="#b27b15"
            />

            <StatCard
              title="Resolution Rate"
              value={
                stats.resolution_rate == null
                  ? 'N/A'
                  : `${stats.resolution_rate}%`
              }
              color="#128765"
            />

            <StatCard
              title="Closed Complaints"
              value={stats.closed}
              color="#475569"
            />

            <StatCard
              title="Rejected Complaints"
              value={stats.rejected}
              color="#c62828"
            />

            <StatCard
              title="Escalated Test Assignments"
              value={stats.escalated}
              color="#c62828"
            />

            <StatCard
              title="Overdue Test Assignments"
              value={stats.overdue}
              color="#d97706"
            />

            <StatCard
              title="Average First Resolution Time"
              value={averageTime}
              color="#2563eb"
              description={
                `Recorded resolution events: ${stats.resolution_sample_size}`
              }
            />

          </div>

          <p style={{
            fontSize: '12px',
            color: '#6b7d8c',
            marginTop: '15px'
          }}>
            Statistics include complaints registered within
            the selected period and their current status.
            Test records may be included.
          </p>

          <div
            className="complaint-form"
            style={{ marginTop: '30px' }}
          >

            <h3>Monthly Complaint Trends</h3>

            <MonthlyChart
              rows={data.monthlyTrends}
            />

            <small>
              Counts are grouped by complaint registration
              month, not resolution month.
            </small>

          </div>

          <div
            className="complaint-form"
            style={{ marginTop: '25px' }}
          >

            <h3>Complaint Status Distribution</h3>

            <BarChart
              rows={data.statusDistribution}
              labelKey="status"
              total={stats.total}
            />

          </div>

          <div
            className="complaint-form"
            style={{ marginTop: '25px' }}
          >

            <h3>Service Category Analysis</h3>

            <BarChart
              rows={data.serviceDistribution}
              labelKey="service_type"
              total={stats.total}
            />

          </div>

          <div
            className="complaint-form"
            style={{ marginTop: '25px' }}
          >

            <h3>Company-wise Complaint Analysis</h3>

            <CompanyTable
              companies={data.companyDistribution}
            />

          </div>

        </>
      )}

    </section>

  );

}