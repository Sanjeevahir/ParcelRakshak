import { useEffect, useState } from 'react';

const API =
  '/api/complaints/analytics/service-reliability';

const serviceNames = {

  ecommerce: 'E-commerce',

  courier: 'Courier Service',

  india_post: 'India Post'

};

const colors = {

  ecommerce: '#2563eb',

  courier: '#128765',

  india_post: '#d97706'

};

function formatRate(value) {

  return value == null

    ? 'N/A'

    : `${Number(value).toFixed(1)}%`;

}

function StatCard({ title, value, color }) {

  return (

    <article className="feature-card">

      <h3>{title}</h3>

      <h2 style={{
        color: color || '#17334c',
        fontSize: '28px',
        margin: '15px 0'
      }}>

        {value}

      </h2>

    </article>

  );

}

// COMPLAINT FREQUENCY CHART

function FrequencyChart({ rows }) {

  const total = rows.reduce(

    (sum, item) => sum + Number(item.total),

    0

  );

  if (!rows.length || total === 0) {

    return (

      <div className="empty-state">
        No complaints in this period.
      </div>

    );

  }

  return (

    <div style={{

      display: 'grid',

      gap: '22px',

      marginTop: '25px'

    }}>

      {rows.map(item => {

        const percentage =
          Number(item.total) / total * 100;

        return (

          <div key={item.issue_category}>

            <div style={{

              display: 'flex',

              justifyContent: 'space-between',

              gap: '15px',

              marginBottom: '8px'

            }}>

              <strong>{item.issue_category}</strong>

              <span>

                {item.total} ({percentage.toFixed(1)}%)

              </span>

            </div>

            <div style={{

              background: '#e9eff2',

              borderRadius: '10px',

              height: '14px',

              overflow: 'hidden'

            }}>

              <div

                role="meter"

                aria-label={item.issue_category}

                aria-valuemin={0}

                aria-valuemax={100}

                aria-valuenow={percentage}

                style={{

                  width: `${percentage}%`,

                  height: '100%',

                  background: '#173f5b',

                  borderRadius: '10px'

                }}

              />

            </div>

          </div>

        );

      })}

    </div>

  );

}

// MONTHLY SERVICE TREND

function MonthlyServiceChart({ rows }) {

  const max = Math.max(

    1,

    ...rows.map(item => Number(item.total))

  );

  return (

    <div style={{

      overflowX: 'auto',

      marginTop: '25px'

    }}>

      <div style={{

        display: 'flex',

        justifyContent: 'space-around',

        alignItems: 'flex-end',

        gap: '20px',

        minWidth: `${Math.max(280, rows.length * 80)}px`,

        height: '235px',

        borderBottom: '1px solid #dce6eb',

        padding: '15px'

      }}>

        {rows.map(item => (

          <div
            key={item.month}
            style={{
              textAlign: 'center',
              minWidth: '48px'
            }}
          >

            <div style={{

              height: '180px',

              display: 'flex',

              alignItems: 'flex-end',

              justifyContent: 'center',

              gap: '5px'

            }}>

              {[

                {
                  value: item.total,
                  color: '#173f5b',
                  label: 'Complaints'
                },

                {
                  value: item.resolved,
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

                      `${Number(bar.value) / max * 150}px`,

                    background: bar.color,

                    borderRadius: '5px 5px 0 0',

                    position: 'relative'

                  }}
                >

                  <span style={{

                    position: 'absolute',

                    top: '-20px',

                    left: 0,

                    right: 0,

                    fontSize: '11px'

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

        flexWrap: 'wrap',

        justifyContent: 'center',

        gap: '20px',

        marginTop: '20px'

      }}>

        <span style={{ color: '#173f5b' }}>
          ■ Complaints Registered
        </span>

        <span style={{ color: '#128765' }}>
          ■ Currently Resolved
        </span>

      </div>

    </div>

  );

}

// MAIN SERVICE RELIABILITY DASHBOARD

export default function ServiceReliability() {

  const [days, setDays] = useState(90);

  const [revision, setRevision] = useState(0);

  const [service, setService] =
    useState('ecommerce');

  const [data, setData] = useState(null);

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

            result.message ||
            'Could not load service analysis.'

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

    load();

    return () => controller.abort();

  }, [days, revision]);

  const selected = data?.services.find(

    item => item.service_type === service

  );

  const issues = data?.issueFrequency.filter(

    item => item.service_type === service

  ) || [];

  const monthly = data?.monthlyTrends.filter(

    item => item.service_type === service

  ) || [];

  return (

    <section

      className="content-section"

      id="service-reliability"

    >

      <div className="section-heading">

        <div>

          <p className="eyebrow">
            SERVICE CATEGORY ANALYTICS
          </p>

          <h2>Service Reliability Reports</h2>

          <p>

            Analyze delivery issues and complaint resolution
            across service categories.

          </p>

        </div>

        <button

          type="button"

          className="button button-muted"

          disabled={loading}

          onClick={() =>
            setRevision(value => value + 1)
          }

        >

          Refresh

        </button>

      </div>

      <div className="complaint-form">

        <div className="form-grid">

          <label>

            Report Date Range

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

          <label>

            Select Service

            <select

              value={service}

              onChange={e =>
                setService(e.target.value)
              }

            >

              <option value="ecommerce">
                E-commerce
              </option>

              <option value="courier">
                Courier Service
              </option>

              <option value="india_post">
                India Post
              </option>

            </select>

          </label>

        </div>

      </div>

      {error && (

        <div className="alert error-alert">

          {error}

        </div>

      )}

      {loading && (

        <div className="empty-state">

          Loading service reports...

        </div>

      )}

      {data && selected && !loading && (

        <>

          <div
            className="about-content-grid"
            style={{ marginTop: '25px' }}
          >

            {data.services.map(item => (

              <article

                className="feature-card"

                key={item.service_type}

              >

                <h3>
                  {serviceNames[item.service_type]}
                </h3>

                <h2 style={{

                  color: colors[item.service_type],

                  fontSize: '30px'

                }}>

                  {item.total}

                </h2>

                <p>
                  Resolved: {item.resolved}
                </p>

                <p>
                  Resolution Rate:
                  {' '}{formatRate(item.resolution_rate)}
                </p>

              </article>

            ))}

          </div>

          <h2 style={{ marginTop: '35px' }}>

            {serviceNames[service]} Detailed Analysis

          </h2>

          <div
            className="about-content-grid"
            style={{

              gridTemplateColumns:
                'repeat(auto-fit, minmax(170px, 1fr))'

            }}
          >

            <StatCard

              title="Total Complaints"

              value={selected.total}

            />

            <StatCard

              title="Resolved"

              value={selected.resolved}

              color="#128765"

            />

            <StatCard

              title="Open Complaints"

              value={selected.open}

              color="#d97706"

            />

            <StatCard

              title="Delivery Delayed"

              value={selected.delayed}

              color="#d97706"

            />

            <StatCard

              title="Parcel Lost"

              value={selected.lost}

              color="#c62828"

            />

            <StatCard

              title="Parcel Damaged"

              value={selected.damaged}

              color="#c62828"

            />

            <StatCard

              title="Wrong Delivery"

              value={selected.wrong_delivery}

              color="#2563eb"

            />

            <StatCard

              title="False Delivery Attempts"

              value={selected.false_attempt}

              color="#7c3aed"

            />

            <StatCard

              title="Agent Behaviour"

              value={selected.agent_behaviour}

              color="#64748b"

            />

          </div>

          <div

            className="complaint-form"

            style={{ marginTop: '30px' }}

          >

            <h3>Complaint Issue Frequency</h3>

            <FrequencyChart rows={issues} />

          </div>

          <div

            className="complaint-form"

            style={{ marginTop: '25px' }}

          >

            <h3>Monthly Service Trends</h3>

            <MonthlyServiceChart rows={monthly} />

          </div>

          <div

            className="complaint-form"

            style={{ marginTop: '25px' }}

          >

            <h3>Service Resolution Comparison</h3>

            <div style={{

              display: 'grid',

              gap: '22px',

              marginTop: '25px'

            }}>

              {data.services.map(item => (

                <div key={item.service_type}>

                  <div style={{

                    display: 'flex',

                    justifyContent: 'space-between',

                    marginBottom: '8px'

                  }}>

                    <strong>

                      {serviceNames[item.service_type]}

                    </strong>

                    <span>

                      {formatRate(item.resolution_rate)}

                    </span>

                  </div>

                  {item.resolution_rate != null && (

                    <div style={{

                      height: '14px',

                      background: '#e9eff2',

                      borderRadius: '10px',

                      overflow: 'hidden'

                    }}>

                      <div

                        role="meter"

                        aria-label={serviceNames[item.service_type]}

                        aria-valuemin={0}

                        aria-valuemax={100}

                        aria-valuenow={item.resolution_rate}

                        style={{

                          height: '100%',

                          width:
                            `${item.resolution_rate}%`,

                          background:
                            colors[item.service_type]

                        }}

                      />

                    </div>

                  )}

                </div>

              ))}

            </div>

          </div>

        </>

      )}

      <div className="about-disclaimer">

        <h3>Report Information</h3>

        <p>

          Reports reflect complaints registered on
          ParcelRakshak, including possible test records.
          Issue percentages represent shares of complaints,
          not failure rates across all delivered parcels.
          These statistics are not verified service reliability ratings.

        </p>

      </div>

    </section>

  );

}