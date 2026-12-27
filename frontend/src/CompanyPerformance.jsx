import { useEffect, useState } from 'react';

const API =
  '/api/complaints/analytics/company-performance';

const serviceNames = {
  ecommerce: 'E-commerce',
  courier: 'Courier Service',
  india_post: 'India Post'
};

function rate(value) {
  return value == null
    ? 'N/A'
    : `${Number(value).toFixed(1)}%`;
}

function hours(value) {
  return value == null
    ? 'N/A'
    : `${Number(value).toFixed(2)} hrs`;
}

function StatCard({ title, value, color }) {

  return (

    <article className="feature-card">

      <h3>{title}</h3>

      <h2 style={{
        color: color || '#17334c',
        fontSize: '27px',
        margin: '15px 0'
      }}>
        {value}
      </h2>

    </article>

  );

}

function MetricBar({ title, value, color }) {

  return (

    <div style={{ marginBottom: '20px' }}>

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        marginBottom: '8px'
      }}>

        <strong>{title}</strong>

        <span>{rate(value)}</span>

      </div>

      {value != null && (

        <div style={{
          background: '#e9eff2',
          height: '12px',
          borderRadius: '10px',
          overflow: 'hidden'
        }}>

          <div
            role="meter"
            aria-label={title}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Number(value)}
            style={{
              height: '100%',
              width: `${Math.min(Number(value), 100)}%`,
              background: color,
              borderRadius: '10px'
            }}
          />

        </div>

      )}

    </div>

  );

}

// INDIVIDUAL COMPANY PERFORMANCE REPORT

function CompanyDetails({ company }) {

  return (

    <div
      className="complaint-form"
      style={{ marginTop: '25px' }}
    >

      <div className="section-heading">

        <div>

          <p className="eyebrow">
            INDIVIDUAL PERFORMANCE REPORT
          </p>

          <h2>{company.company_name}</h2>

          <p>
            {serviceNames[company.service_type] ||
              company.service_type}
          </p>

        </div>

        <span className="status-pill">
          Test Company
        </span>

      </div>

      <div
        className="about-content-grid"
        style={{
          gridTemplateColumns:
            'repeat(auto-fit, minmax(160px, 1fr))'
        }}
      >

        <StatCard
          title="Assigned"
          value={company.assigned}
        />

        <StatCard
          title="Responded"
          value={company.responded}
          color="#2563eb"
        />

        <StatCard
          title="Resolved"
          value={company.resolved}
          color="#128765"
        />

        <StatCard
          title="Escalated"
          value={company.escalated}
          color="#c62828"
        />

        <StatCard
          title="On-Time Responses"
          value={company.on_time}
          color="#128765"
        />

        <StatCard
          title="Missed First Deadlines"
          value={company.missed_deadlines}
          color="#c62828"
        />

        <StatCard
          title="Currently Overdue"
          value={company.currently_overdue}
          color="#d97706"
        />

        <StatCard
          title="Average Response Time"
          value={hours(company.average_response_hours)}
          color="#2563eb"
        />

      </div>

      <div style={{ marginTop: '30px' }}>

        <h3>Performance Indicators</h3>

        <MetricBar
          title="Response Rate"
          value={company.response_rate}
          color="#2563eb"
        />

        <MetricBar
          title="Resolution Rate"
          value={company.resolution_rate}
          color="#128765"
        />

        <MetricBar
          title="Deadline Compliance"
          value={company.deadline_compliance}
          color="#d97706"
        />

        <MetricBar
          title="Response Approval Rate"
          value={company.approval_rate}
          color="#7c3aed"
        />

      </div>

      <h3>Company Response Review Statistics</h3>

      <div className="about-content-grid">

        <StatCard
          title="Approved Responses"
          value={company.approved}
          color="#128765"
        />

        <StatCard
          title="Rejected Responses"
          value={company.rejected}
          color="#c62828"
        />

        <StatCard
          title="Pending Review"
          value={company.pending}
          color="#d97706"
        />

      </div>

    </div>

  );

}

// MAIN PERFORMANCE DASHBOARD

export default function CompanyPerformance() {

  const [days, setDays] = useState(90);

  const [revision, setRevision] = useState(0);

  const [data, setData] = useState(null);

  const [selectedCompany, setSelectedCompany] =
    useState('');

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');

  useEffect(() => {

    const controller = new AbortController();

    async function load() {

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
            result.message || 'Could not load performance.'
          );

        }

        if (!controller.signal.aborted) {

          setData(result);

          setSelectedCompany(current =>

            result.companies.some(
              company => String(company.id) === current
            )

              ? current

              : String(result.companies[0]?.id || '')

          );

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

    load();

    return () => controller.abort();

  }, [days, revision]);

  const stats = data?.summary;

  const company = data?.companies.find(

    item => String(item.id) === selectedCompany

  );

  return (

    <section
      className="content-section"
      id="company-performance"
    >

      <div className="section-heading">

        <div>

          <p className="eyebrow">
            COMPANY PERFORMANCE MANAGEMENT
          </p>

          <h2>Company Performance Analytics</h2>

          <p>
            Monitor response efficiency, assignment
            resolution and deadline compliance for test companies.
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

          Performance Date Range

          <select
            value={days}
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

      {error && (

        <div className="alert error-alert">
          {error}
        </div>

      )}

      {loading && (

        <div className="empty-state">
          Loading company performance...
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
              title="Listed Test Companies"
              value={data.totalCompanies}
            />

            <StatCard
              title="Total Assigned"
              value={stats.assigned}
            />

            <StatCard
              title="Response Rate"
              value={rate(stats.response_rate)}
              color="#2563eb"
            />

            <StatCard
              title="Resolution Rate"
              value={rate(stats.resolution_rate)}
              color="#128765"
            />

            <StatCard
              title="Average First Response Time"
              value={hours(stats.average_response_hours)}
              color="#2563eb"
            />

            <StatCard
              title="Deadline Compliance"
              value={rate(stats.deadline_compliance)}
              color="#128765"
            />

            <StatCard
              title="Missed First Deadlines"
              value={stats.missed_deadlines}
              color="#c62828"
            />

            <StatCard
              title="Escalated Assignments"
              value={stats.escalated}
              color="#c62828"
            />

          </div>

          <div
            className="complaint-form"
            style={{ marginTop: '25px' }}
          >

            <h3>Company Performance Comparison</h3>

            <div style={{ overflowX: 'auto' }}>

              <table style={{
                width: '100%',
                minWidth: '850px',
                borderCollapse: 'collapse',
                marginTop: '20px'
              }}>

                <thead>

                  <tr style={{
                    background: '#edf7f4',
                    textAlign: 'left'
                  }}>

                    {[
                      'Company',
                      'Assigned',
                      'Response Rate',
                      'Resolution Rate',
                      'Average Response',
                      'Deadline Compliance'
                    ].map(label => (

                      <th
                        key={label}
                        style={{ padding: '14px' }}
                      >
                        {label}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {data.companies.map(item => (

                    <tr
                      key={item.id}
                      style={{
                        borderBottom: '1px solid #e4ecef'
                      }}
                    >

                      <td style={{ padding: '14px' }}>
                        <strong>{item.company_name}</strong>
                      </td>

                      <td style={{ padding: '14px' }}>
                        {item.assigned}
                      </td>

                      <td style={{ padding: '14px' }}>
                        {rate(item.response_rate)}
                      </td>

                      <td style={{
                        padding: '14px',
                        color: '#128765'
                      }}>
                        {rate(item.resolution_rate)}
                      </td>

                      <td style={{ padding: '14px' }}>
                        {hours(item.average_response_hours)}
                      </td>

                      <td style={{ padding: '14px' }}>
                        {rate(item.deadline_compliance)}
                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            {data.totalCompanies > 200 && (
              <p>Showing the first 200 companies by assignment volume.</p>
            )}

          </div>

          <div
            className="complaint-form"
            style={{ marginTop: '25px' }}
          >

            <label>

              Select Company for Detailed Report

              <select
                value={selectedCompany}
                onChange={e =>
                  setSelectedCompany(e.target.value)
                }
              >

                <option value="">
                  Select Company
                </option>

                {data.companies.map(item => (

                  <option
                    key={item.id}
                    value={item.id}
                  >
                    {item.company_name}
                  </option>

                ))}

              </select>

            </label>

          </div>

          {company && (

            <CompanyDetails company={company} />

          )}

        </>

      )}

      <div className="about-disclaimer">

        <h3>Performance Data Information</h3>

        <p>
          These statistics reflect internal ParcelRakshak
          test assignments registered during the selected period.
          Deadline compliance uses the earliest recorded deadline,
          where deadline change history is available.
          These results are not verified ratings of real companies.
        </p>

      </div>

    </section>

  );

}