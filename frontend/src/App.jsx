import { useEffect, useState } from 'react';
import EvidencePanel from './EvidencePanel';
import NotificationDashboard from './NotificationDashboard';
import CompanyManagement from './CompanyManagement';
import {AdminResponseDashboard,UserResponsePanel} from './CompanyResponses';
import EscalationDashboard from './EscalationDashboard';
import GovernmentGrievance from './GovernmentGrievance';
import ComplaintAssistant from './ComplaintAssistant';
import ResponsiveNavigation from './ResponsiveNavigation';
import {
  AnalyticsDashboard,
  CompanyPerformance,
  ServiceReliability,
  AnalyticsExport,
  ComplaintReports,
  CompanyPortal
} from './LazyModules';
const copy = {
  en: {
    navHome: 'Home', navComplaints: 'My complaints', navRights: 'Consumer rights', navTrack: 'Track complaint',
    eyebrow: 'CONSUMER HELP • PARCEL ACCOUNTABILITY',
    title: 'Your parcel. Your rights. Your voice.',
    subtitle: 'A single place to document delivery problems, prepare complaints and understand the next steps.',
    report: 'Register a complaint', track: 'Track a complaint',
    choose: 'Choose the service', ecommerce: 'E-commerce', courier: 'Courier service', post: 'India Post',
    company: 'Company / service provider', companyPlaceholder: 'e.g. Amazon, Delhivery, India Post',
    issue: 'What went wrong?', issuePlaceholder: 'Select a problem',
    issues: ['Delivery delayed', 'Wrong delivery address / location', 'Address or phone correction request', 'Order cancellation problem', 'Parcel lost', 'Parcel damaged or tampered', 'Wrong or missing item', 'Delivery agent behaviour', 'False delivery attempt', 'Other'],
    ref: 'Order / tracking / consignment number', refPlaceholder: 'Enter reference number (if available)',
    description: 'Describe your problem', descriptionPlaceholder: 'Tell us what happened, when it happened and what help you need.',
    contact: 'Your email or mobile number', contactPlaceholder: 'For updates (do not enter sensitive information)',
    submit: 'Submit complaint', submitting: 'Submitting…',
    note: 'Please do not enter passwords, OTPs, full card details or other secret information.',
    recent: 'Recent complaints', refresh: 'Refresh', empty: 'No complaints have been registered yet.',
    status: 'Status', created: 'Created', success: 'Complaint registered', successText: 'Save this reference number to check your complaint later:',
    error: 'Could not submit the complaint. Check that the backend and database are running.',
    helpTitle: 'What ParcelRakshak can do', helpText: 'We help you organize evidence, prepare a complaint and find the correct official channel. Direct company or government submission requires an authorized integration or your action on the official portal.',
    three: 'Three service categories', threeText: 'E-commerce • Courier • India Post',
    bilingual: 'Hindi + English', bilingualText: 'Switch language whenever you need.',
    evidence: 'Evidence-ready', evidenceText: 'Keep receipts, tracking screenshots and parcel photos ready.',
    footer: 'A consumer-help project. Not a government website and not affiliated with the companies listed.',
    trackTitle: 'Track your complaint', trackPlaceholder: 'Enter your ParcelRakshak reference ID', trackButton: 'Track now', tracking: 'Checking…', trackNotFound: 'No complaint found. Please check the reference ID.', trackError: 'Unable to track right now. Please try again.', trackCompany: 'Company', trackIssue: 'Issue', trackStatus: 'Current status', trackCreated: 'Submitted on', trackUpdated: 'Last updated',
    language: 'हिन्दी'
  },
  hi: {
    navHome: 'होम', navComplaints: 'मेरी शिकायतें', navRights: 'उपभोक्ता अधिकार', navTrack: 'शिकायत ट्रैक करें',
    eyebrow: 'उपभोक्ता सहायता • पार्सल जवाबदेही',
    title: 'आपका पार्सल। आपके अधिकार। आपकी आवाज़।',
    subtitle: 'डिलीवरी की समस्या दर्ज करें, शिकायत तैयार करें और आगे के सही कदम समझें।',
    report: 'शिकायत दर्ज करें', track: 'शिकायत ट्रैक करें',
    choose: 'सेवा चुनें', ecommerce: 'ई-कॉमर्स', courier: 'कूरियर सेवा', post: 'इंडिया पोस्ट',
    company: 'कंपनी / सेवा प्रदाता', companyPlaceholder: 'जैसे Amazon, Delhivery, India Post',
    issue: 'क्या समस्या हुई?', issuePlaceholder: 'समस्या चुनें',
    issues: ['डिलीवरी में देरी', 'गलत डिलीवरी पता / जगह', 'पता या मोबाइल सुधार का अनुरोध', 'ऑर्डर कैंसिल करने में समस्या', 'पार्सल खो गया', 'पार्सल खराब या छेड़छाड़ हुआ', 'गलत या सामान गायब', 'डिलीवरी एजेंट का व्यवहार', 'बिना आए डिलीवरी प्रयास दिखाना', 'अन्य'],
    ref: 'ऑर्डर / ट्रैकिंग / कंसाइनमेंट नंबर', refPlaceholder: 'रेफरेंस नंबर लिखें (यदि उपलब्ध हो)',
    description: 'अपनी समस्या बताएं', descriptionPlaceholder: 'क्या हुआ, कब हुआ और आपको किस मदद की जरूरत है?',
    contact: 'आपका ईमेल या मोबाइल नंबर', contactPlaceholder: 'अपडेट के लिए (गोपनीय जानकारी न दें)',
    submit: 'शिकायत जमा करें', submitting: 'जमा हो रही है…',
    note: 'पासवर्ड, OTP, कार्ड की पूरी जानकारी या कोई गोपनीय जानकारी न लिखें।',
    recent: 'हाल की शिकायतें', refresh: 'रिफ्रेश', empty: 'अभी तक कोई शिकायत दर्ज नहीं हुई है।',
    status: 'स्थिति', created: 'दर्ज तारीख', success: 'शिकायत दर्ज हो गई', successText: 'बाद में स्थिति देखने के लिए यह नंबर सुरक्षित रखें:',
    error: 'शिकायत जमा नहीं हुई। Backend और database चालू हैं या नहीं, जांचें।',
    helpTitle: 'ParcelRakshak क्या कर सकता है', helpText: 'हम सबूत व्यवस्थित करने, शिकायत तैयार करने और सही आधिकारिक माध्यम खोजने में मदद करते हैं। कंपनी या सरकारी पोर्टल पर सीधे शिकायत भेजने के लिए अधिकृत इंटीग्रेशन या आपकी कार्रवाई जरूरी है।',
    three: 'तीन सेवा श्रेणियां', threeText: 'ई-कॉमर्स • कूरियर • इंडिया पोस्ट',
    bilingual: 'हिंदी + English', bilingualText: 'जरूरत के अनुसार भाषा बदलें।',
    evidence: 'सबूत तैयार रखें', evidenceText: 'रसीद, ट्रैकिंग स्क्रीनशॉट और पार्सल की फोटो सुरक्षित रखें।',
    footer: 'यह उपभोक्ता सहायता प्रोजेक्ट है। यह सरकारी वेबसाइट नहीं है और सूचीबद्ध कंपनियों से संबद्ध नहीं है।',
    trackTitle: 'अपनी शिकायत ट्रैक करें', trackPlaceholder: 'ParcelRakshak रेफरेंस ID दर्ज करें', trackButton: 'अभी ट्रैक करें', tracking: 'जांच हो रही है…', trackNotFound: 'शिकायत नहीं मिली। कृपया रेफरेंस ID जांचें।', trackError: 'अभी ट्रैक नहीं हो पा रहा है। कृपया दोबारा कोशिश करें।', trackCompany: 'कंपनी', trackIssue: 'समस्या', trackStatus: 'वर्तमान स्थिति', trackCreated: 'जमा करने की तारीख', trackUpdated: 'अंतिम अपडेट',
    language: 'English'
  }
};

const serviceNames = {
  en: { ecommerce: 'E-commerce', courier: 'Courier service', india_post: 'India Post' },
  hi: { ecommerce: 'ई-कॉमर्स', courier: 'कूरियर सेवा', india_post: 'इंडिया पोस्ट' }
};

function AdminDashboard({ account, logout }) {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const statuses = [
  'Registered',
  'Under Review',
  'In Progress',
  'Company Contacted',
  'Resolved',
  'Rejected',
  'Closed'
];

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError('');

      try {
        const response = await fetch(
          `/api/complaints/official/all?page=${page}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('prToken') || ''}`
            },
            signal: controller.signal
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Could not load complaints.');
        }

        setRows(data.complaints || []);
        setHasMore(Boolean(data.hasMore));

      } catch (err) {
        if (err.name !== 'AbortError') {
          setRows([]);
          setHasMore(false);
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
  }, [page, refresh]);

  async function updateStatus(event, referenceId) {
    event.preventDefault();

    const status = new FormData(event.currentTarget).get('status');

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch(
        `/api/complaints/official/${encodeURIComponent(referenceId)}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('prToken') || ''}`
          },
          body: JSON.stringify({ status })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Status update failed.');
      }

      setRows(current => current.map(item =>
        item.reference_id === referenceId
          ? { ...item, ...data.complaint }
          : item
      ));

      setMessage(`${referenceId}: status updated successfully.`);

    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell">

      <header className="topbar">
        <a className="brand" href="#admin">
          <span className="brand-mark">✓</span>
          <span>Parcel<span>Rakshak</span></span>
        </a>

        <ResponsiveNavigation className="main-navigation">
          <a href="#admin">Dashboard</a>
          <a href="#all-complaints">All Complaints</a>
          <a href="#email-delivery">Email Delivery</a>
          <a href="#company-management">Companies</a>
          <a href="#company-responses">Company Responses</a>
          <a href="#escalation-management">Escalations</a>
          <a href="#admin-analytics">Analytics</a>
          <a href="#company-performance">Performance</a>
          <a href="#service-reliability">Service Reports</a>
          <a href="#analytics-export">Export Reports</a>
        </ResponsiveNavigation>

        <button className="language-button" onClick={logout}>
          Logout
        </button>
      </header>

      <section className="content-section" id="admin">
        <div className="about-hero">
          <p className="eyebrow">PARCELRAKSHAK OFFICIAL PORTAL</p>
          <h2>Admin Dashboard</h2>
          <p>Welcome, {account.name}</p>
          <p>Manage complaints and update their current status.</p>
        </div>

        <div className="about-content-grid">
          <article className="about-info-card">
            <h3>Complaints on this page</h3>
            <h2>{rows.length}</h2>
          </article>

          <article className="about-info-card">
            <h3>Registered on this page</h3>
            <h2>
              {rows.filter(item => item.status === 'Registered').length}
            </h2>
          </article>

          <article className="about-info-card">
            <h3>Resolved on this page</h3>
            <h2>
              {rows.filter(item => item.status === 'Resolved').length}
            </h2>
          </article>
        </div>
      </section>

      <section
        className="content-section complaints-section"
        id="all-complaints"
      >
        <div className="section-heading">
          <div>
            <p className="eyebrow">COMPLAINT MANAGEMENT</p>
            <h2>All Complaints</h2>
          </div>

          <button
            className="button button-muted"
            disabled={loading || busy}
            onClick={() => setRefresh(value => value + 1)}
          >
            Refresh
          </button>
        </div>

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

        {loading ? (
          <div className="empty-state">Loading complaints...</div>
        ) : rows.length === 0 ? (
          <div className="empty-state">No complaints to display.</div>
        ) : (
          rows.map(item => (
            <article
              className="complaint-form"
              key={item.id}
              style={{ marginBottom: '18px' }}
            >
              <div className="section-heading compact">
                <h3>{item.reference_id}</h3>
                <span className="status-pill">{item.status}</span>
              </div>

              <p><strong>Company:</strong> {item.company_name}</p>
              <p><strong>Issue:</strong> {item.issue_type}</p>
              <p><strong>Service:</strong> {item.service_type}</p>
              <p>
                <strong>Order reference:</strong>{' '}
                {item.order_reference || 'Not provided'}
              </p>

              <p>
                <strong>Submitted:</strong>{' '}
                {new Date(item.created_at).toLocaleString()}
              </p>

              <p>
                <strong>Last updated:</strong>{' '}
                {new Date(item.updated_at).toLocaleString()}
              </p>

              <details>
                <summary>View complaint description</summary>
                <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {item.description}
                </p>
              </details>

              <form
                onSubmit={event => updateStatus(event, item.reference_id)}
              >
                <div className="form-grid">
                  <label>
                    Update Status
                    <select
                      key={item.status}
                      name="status"
                      defaultValue={item.status}
                      disabled={busy}
                      required
                    >
                      {!statuses.includes(item.status) && (
                        <option value={item.status}>{item.status}</option>
                      )}

                      {statuses.map(status => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="form-bottom">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={busy}
                  >
                    {busy ? 'Please wait...' : 'Update Status'}
                  </button>
                </div>
              </form>
              <EvidencePanel
               referenceId={item.reference_id}
               official={true}
              />
            </article>
          ))
        )}

        <div className="form-bottom">
          <button
            className="button button-muted"
            disabled={page === 1 || loading || busy}
            onClick={() => setPage(value => value - 1)}
          >
            Previous
          </button>

          <span>Page {page}</span>

          <button
            className="button button-muted"
            disabled={!hasMore || loading || busy}
            onClick={() => setPage(value => value + 1)}
          >
            Next
          </button>
        </div>
      </section>
      <NotificationDashboard official={true} />
      <CompanyManagement complaints={rows} />
      <AdminResponseDashboard />
      <EscalationDashboard />
      <AnalyticsDashboard />
      <CompanyPerformance />
      <ServiceReliability />
      <AnalyticsExport />
      <footer>
        <p>ParcelRakshak Official Dashboard</p>
      </footer>

    </div>
  );
}


function App() {
  const [lang, setLang] = useState('en');
  const t = copy[lang];
  const [form, setForm] = useState({
    serviceType: 'ecommerce', companyName: '', issueType: '', orderReference: '', description: '', contact: ''
  });
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [newReference, setNewReference] = useState('');
  const [authMode, setAuthMode] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [account, setAccount] = useState(() => { try { return JSON.parse(localStorage.getItem('prUser') || 'null'); } catch { return null; } });
  const [authForm, setAuthForm] = useState({ fullName:'', email:'', mobile:'', password:'', otp:'', newPassword:'', loginType:'user' });
  const [profileMessage, setProfileMessage] = useState('');
  const [trackingReference, setTrackingReference] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingMessage, setTrackingMessage] = useState('');
  const [trackedComplaint, setTrackedComplaint] = useState(null);
  const token = () => localStorage.getItem('prToken') || '';
  async function authAction(event) {
    event.preventDefault(); setAuthBusy(true); setAuthMessage('');
    const routes = { register:'/api/auth/register', login:'/api/auth/login', forgotId:'/api/auth/forgot-user-id', forgotIdVerify:'/api/auth/forgot-user-id/verify', forgotPassword:'/api/auth/forgot-password/request', resetPassword:'/api/auth/forgot-password/reset' };
    const body = authMode === 'register' ? authForm : authMode === 'login' ? {email:authForm.email,password:authForm.password,loginType:authForm.loginType} : authMode === 'forgotId' || authMode === 'forgotPassword' ? {email:authForm.email} : authMode === 'forgotIdVerify' ? {email:authForm.email,otp:authForm.otp} : {email:authForm.email,otp:authForm.otp,newPassword:authForm.newPassword};
    try { const r=await fetch(routes[authMode],{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); const d=await r.json(); if(!r.ok) throw new Error(d.message||'Request failed');
      if(d.token){localStorage.setItem('prToken',d.token);localStorage.setItem('prUser',JSON.stringify(d.user));setAccount(d.user);setAuthMode('');await loadComplaints();}
      else setAuthMessage(d.message);
    } catch(e){setAuthMessage(e.message);} finally{setAuthBusy(false);}
  }
  async function saveProfile(event){event.preventDefault();setProfileMessage('');try{const r=await fetch('/api/profile',{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token()}`},body:JSON.stringify({fullName:account.name,mobile:account.mobile})});const d=await r.json();if(!r.ok)throw new Error(d.message);localStorage.setItem('prUser',JSON.stringify(d.user));setAccount(d.user);setProfileMessage(d.message);}catch(e){setProfileMessage(e.message);}}
  function logout(){localStorage.removeItem('prToken');localStorage.removeItem('prUser');setAccount(null);setComplaints([]);}


  async function loadComplaints() {
    try {
      if (!token()) { setComplaints([]); return; }
      const response = await fetch('/api/complaints', { headers: { Authorization: `Bearer ${token()}` } });
      if (!response.ok) throw new Error('API unavailable');
      const data = await response.json();
      setComplaints(data.complaints || []);
    } catch {
      setComplaints([]);
    }
  }

  async function trackComplaint(event) {
    event.preventDefault();
    const reference = trackingReference.trim();
    if (!reference) return;
    setTrackingLoading(true);
    setTrackingMessage('');
    setTrackedComplaint(null);
    try {
      const response = await fetch(`/api/complaints/${encodeURIComponent(reference)}`);
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 404) throw new Error(t.trackNotFound);
        throw new Error(data.message || t.trackError);
      }
      setTrackedComplaint(data.complaint);
    } catch (error) {
      setTrackingMessage(error.message || t.trackError);
    } finally {
      setTrackingLoading(false);
    }
  }

  useEffect(() => { loadComplaints(); }, []);

  function update(field, value) {
    setForm(current => ({ ...current, [field]: value }));
  }

  async function submitComplaint(event) {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    setNewReference('');
    try {
      const response = await fetch('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token() ? { Authorization: `Bearer ${token()}` } : {}) },
        body: JSON.stringify(form)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Request failed');
      setNewReference(data.complaint.reference_id);
      setMessage(t.success);
      setForm({ serviceType: 'ecommerce', companyName: '', issueType: '', orderReference: '', description: '', contact: '' });
      await loadComplaints();
    } catch {
      setMessage(t.error);
    } finally {
      setLoading(false);
    }
  }
  if (account?.role === 'official') {
  return <AdminDashboard account={account} logout={logout} />;
}

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="ParcelRakshak home">
          <span className="brand-mark">盾</span>
          <span>Parcel<span>Rakshak</span></span>
        </a>
        <nav>
        <a href="#home">{t.navHome}</a>
        <a href="#complaints">{t.navComplaints}</a>
        <a href="#rights">{t.navRights}</a>
        <a href="#track-complaint">{t.navTrack}</a>
        <a href="#about">About Us</a>
        {account?.role === 'user' && (
         <a href="#government-grievance">
            Government Grievance
          </a>
        )}
        {account?.role === 'user' && (
          <a href="#complaint-reports">
            Reports
          </a>
        )}
      </nav>

<div className="top-actions">

  {account && (
    <NotificationDashboard
      key={account.userId || account.email}
    />
  )}
   {!account && (
  <a
    className="language-button"
    href="/?portal=company"
  >
    Company Login
  </a>
)}
  <button
    className="language-button"
    onClick={() => {
      setAuthForm(f => ({
        ...f,
        loginType: 'official'
      }));
      setAuthMode('login');
    }}
  >
    Official Login
  </button>

  <button
    className="language-button"
    onClick={() => {
      setAuthForm(f => ({
        ...f,
        loginType: 'user'
      }));
      account ? logout() : setAuthMode('login');
    }}
  >
    {account ? 'Logout' : 'User Login'}
  </button>

  <button
    className="language-button"
    onClick={() => setAuthMode('register')}
  >
    {account ? account.name : 'Create Account'}
  </button>

  <button
    className="language-button"
    onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
  >
    {t.language}
  </button>

</div>

      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-copy">
            <p className="eyebrow">{t.eyebrow}</p>
            <h1>{t.title}</h1>
            <p className="hero-subtitle">{t.subtitle}</p>
            <div className="hero-actions">
              <a className="button button-light" href="#register">{t.report} <span>→</span></a>
              <a className="button button-outline" href="#track-complaint">{t.track}</a>
            </div>
            <p className="hero-trust">✓ Consumer-first &nbsp; ✓ Hindi + English &nbsp; ✓ Complaint reference ID</p>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-one"></div><div className="orbit orbit-two"></div>
            <div className="parcel-box"><div className="box-tape"></div><div className="box-label">PR<br/>✓</div></div>
            <div className="shield">✓</div>
            <div className="floating-card">Complaint protected <b>● Recorded</b></div>
          </div>
        </section>

        <section className="feature-grid" aria-label="Platform features">
          <article className="feature-card"><span className="feature-icon">▣</span><h3>{t.three}</h3><p>{t.threeText}</p></article>
          <article className="feature-card"><span className="feature-icon">文</span><h3>{t.bilingual}</h3><p>{t.bilingualText}</p></article>
          <article className="feature-card"><span className="feature-icon">✓</span><h3>{t.evidence}</h3><p>{t.evidenceText}</p></article>
        </section>

        <section className="content-section" id="register">
          <div className="section-heading">
            <div><p className="eyebrow">PARCELRAKSHAK SUPPORT</p><h2>{t.report}</h2><p>{t.helpText}</p></div>
            <span className="section-symbol">✦</span>
          </div>
          <ComplaintAssistant
  lang={lang}
  issues={t.issues}
  description={form.description}
  onApply={values => {
    setForm(current => ({
      ...current,
      ...values
    }));
  }}
/>
          <form className="complaint-form" onSubmit={submitComplaint}>
            <div className="form-grid">
              <label>{t.choose}
                <select value={form.serviceType} onChange={e => update('serviceType', e.target.value)}>
                  <option value="ecommerce">{t.ecommerce}</option>
                  <option value="courier">{t.courier}</option>
                  <option value="india_post">{t.post}</option>
                </select>
              </label>
              <label>{t.company}
                <input value={form.companyName} onChange={e => update('companyName', e.target.value)} placeholder={t.companyPlaceholder} required maxLength="100"/>
              </label>
              <label>{t.issue}
                <select value={form.issueType} onChange={e => update('issueType', e.target.value)} required>
                  <option value="">{t.issuePlaceholder}</option>
                  {t.issues.map(issue => <option key={issue} value={issue}>{issue}</option>)}
                </select>
              </label>
              <label>{t.ref}
                <input value={form.orderReference} onChange={e => update('orderReference', e.target.value)} placeholder={t.refPlaceholder} maxLength="100"/>
              </label>
              <label className="full-width">{t.description}
                <textarea value={form.description} onChange={e => update('description', e.target.value)} placeholder={t.descriptionPlaceholder} required minLength="10" maxLength="3000" rows="5"/>
              </label>
              <label className="full-width">{t.contact}
                <input value={form.contact} onChange={e => update('contact', e.target.value)} placeholder={t.contactPlaceholder} required maxLength="150"/>
              </label>
            </div>
            <div className="form-bottom">
              <p>{t.note}</p>
              <button className="button button-primary" disabled={loading}>{loading ? t.submitting : t.submit} <span>→</span></button>
            </div>
            {message && <div className={newReference ? 'alert success-alert' : 'alert error-alert'} role="status">
              <strong>{message}</strong>
              {newReference && <p>{t.successText} <b>{newReference}</b></p>}
            </div>}
          </form>
        </section>

        <section className="content-section" id="track-complaint">
          <div className="section-heading">
            <div><p className="eyebrow">PARCELRAKSHAK TRACKING</p><h2>{t.trackTitle}</h2></div>
          </div>
          <form className="complaint-form" onSubmit={trackComplaint}>
            <div className="form-grid">
              <label className="full-width">
                {t.trackTitle}
                <input
                  value={trackingReference}
                  onChange={event => setTrackingReference(event.target.value.toUpperCase())}
                  placeholder={t.trackPlaceholder}
                  maxLength="40"
                  required
                />
              </label>
            </div>
            <div className="form-bottom">
              <p>{trackingMessage}</p>
              <button className="button button-primary" disabled={trackingLoading}>
                {trackingLoading ? t.tracking : t.trackButton}
              </button>
            </div>
            {trackedComplaint && (
              <div className="alert success-alert" role="status">
                <strong>{trackedComplaint.reference_id}</strong>
                <p>{t.trackCompany}: {trackedComplaint.company_name}</p>
                <p>{t.trackIssue}: {trackedComplaint.issue_type}</p>
                <p>{t.trackStatus}: <b>{trackedComplaint.status}</b></p>
                <p>{t.trackCreated}: {new Date(trackedComplaint.created_at).toLocaleString()}</p>
                <p>{t.trackUpdated}: {new Date(trackedComplaint.updated_at).toLocaleString()}</p>
              </div>
            )}
          </form>
        </section>

        {account && <section className="content-section"><div className="section-heading"><div><p className="eyebrow">USER DASHBOARD</p><h2>Welcome, {account.name}</h2><p>Your User ID: <b>{account.userId}</b> · Your complaints are private to your account.</p></div></div><form className="complaint-form profile-form" onSubmit={saveProfile}><div className="form-grid"><label>Full name<input value={account.name} onChange={e=>setAccount({...account,name:e.target.value})} required minLength="2"/></label><label>Email (verified login ID)<input value={account.email} readOnly/></label><label>Mobile number<input value={account.mobile} onChange={e=>setAccount({...account,mobile:e.target.value})} required/></label></div><div className="form-bottom"><p>{profileMessage}</p><button className="button button-primary">Save profile</button></div></form></section>}

        <section className="content-section complaints-section" id="complaints">
          <div className="section-heading compact">
            <div><p className="eyebrow">YOUR CASE RECORDS</p><h2>{t.recent}</h2></div>
            <button className="button button-muted" onClick={loadComplaints}>{t.refresh} ↻</button>
          </div>
          {complaints.length === 0 ? <div className="empty-state">{t.empty}</div> : (
            <div className="complaint-list">
              {complaints.map(item => <article className="complaint-row" key={item.id}>
                <div><b>{item.reference_id}</b><p>{item.issue_type} · {serviceNames[lang][item.service_type] || item.service_type}</p></div>
                <div className="complaint-meta"><span className="status-pill">{item.status}</span><small>{new Date(item.created_at).toLocaleDateString()}</small></div>
              </article>)}
            </div>
          )}
        </section>
        {account && account.role !== 'official' && (
  <section className="content-section" id="evidence">
    <div className="section-heading">
      <div>
        <p className="eyebrow">SUPPORTING DOCUMENTS</p>
        <h2>My Complaint Evidence</h2>
        <p>Upload supporting documents for your complaints.</p>
      </div>
    </div>

    {complaints.length === 0 ? (
      <div className="empty-state">
        Register a complaint before uploading evidence.
      </div>
    ) : (
      complaints.map(item => (
        <EvidencePanel
          key={item.id}
          referenceId={item.reference_id}
        />
      ))
    )}
  </section>
)}
{account?.role === 'user' && (
  <section
    className="content-section"
    id="user-company-responses"
  >
    <div className="section-heading">
      <div>
        <h2>My Company Responses</h2>

        <p>
          View approved responses for your complaints.
        </p>
      </div>
    </div>

    {complaints.length === 0 ? (
      <div className="empty-state">
        No complaints available.
      </div>
    ) : (
      complaints.map(item => (
        <UserResponsePanel
          key={item.id}
          referenceId={item.reference_id}
        />
      ))
    )}

  </section>
)}
{account?.role === 'user' && (
  <GovernmentGrievance
    complaints={complaints}
  />
)}
{account?.role === 'user' && (
  <ComplaintReports
    complaints={complaints}
  />
)}
        <section className="rights-panel" id="rights">
          <div><p className="eyebrow">KNOW YOUR NEXT STEP</p><h2>{t.helpTitle}</h2><p>{t.helpText}</p></div>
          <a href="https://consumerhelpline.gov.in/" target="_blank" rel="noreferrer">National Consumer Helpline ↗</a>
          <a href="https://e-jagriti.gov.in/" target="_blank" rel="noreferrer">e-Jagriti consumer commission portal ↗</a>
        </section>
      </main>

      {authMode && <div className="auth-backdrop" role="dialog" aria-modal="true"><form className="auth-card" onSubmit={authAction}><button type="button" className="auth-close" onClick={()=>{setAuthMode('');setAuthMessage('')}}>×</button><p className="eyebrow">PARCELRAKSHAK ACCOUNT</p><h2>{({register:'Create account',login:'Login',forgotId:'Recover User ID',forgotIdVerify:'Verify User ID OTP',forgotPassword:'Forgot password',resetPassword:'Reset password'})[authMode]}</h2>
      {authMode==='register' && <><label>Full name<input required minLength="2" value={authForm.fullName} onChange={e=>setAuthForm({...authForm,fullName:e.target.value})}/></label><label>Mobile number<input required value={authForm.mobile} onChange={e=>setAuthForm({...authForm,mobile:e.target.value})}/></label></>}
      <label>Registered email<input type="email" required value={authForm.email} onChange={e=>setAuthForm({...authForm,email:e.target.value})}/></label>
      {(authMode==='login'||authMode==='register') && <label>Password<input type="password" required minLength="8" value={authForm.password} onChange={e=>setAuthForm({...authForm,password:e.target.value})}/></label>}
      {authMode==='login' && <label>Login type<select value={authForm.loginType} onChange={e=>setAuthForm({...authForm,loginType:e.target.value})}><option value="user">User Login</option><option value="official">Official Login</option></select></label>}
      {(authMode==='forgotIdVerify'||authMode==='resetPassword') && <label>6-digit email OTP<input required inputMode="numeric" maxLength="6" value={authForm.otp} onChange={e=>setAuthForm({...authForm,otp:e.target.value})}/></label>}
      {authMode==='resetPassword' && <label>New password<input type="password" required minLength="8" value={authForm.newPassword} onChange={e=>setAuthForm({...authForm,newPassword:e.target.value})}/></label>}
      <button className="button button-primary" disabled={authBusy}>{authBusy?'Please wait…': 'Continue'}</button>{authMessage&&<div className="alert">{authMessage}</div>}
      <div className="auth-links">{authMode==='login'?<><button type="button" onClick={()=>{setAuthMode('register');setAuthMessage('')}}>Create account</button><button type="button" onClick={()=>setAuthMode('forgotPassword')}>Forgot password?</button><button type="button" onClick={()=>setAuthMode('forgotId')}>Forgot User ID?</button></>:null}{authMode==='register'&&<button type="button" onClick={()=>setAuthMode('login')}>Already registered? Login</button>}{authMode==='forgotId'&&<button type="button" onClick={()=>setAuthMode('forgotIdVerify')}>I received OTP – verify</button>}{authMode==='forgotPassword'&&<button type="button" onClick={()=>setAuthMode('resetPassword')}>I received OTP – reset password</button>}</div></form></div>}
            <section className="about-page" id="about">

  <div className="about-hero">
    <p className="eyebrow">ABOUT PARCELRAKSHAK</p>
    <h2>Making Consumer Support Simple, Clear and Accessible.</h2>
    <p>
      ParcelRakshak is an independent consumer-help platform designed
      to help people document parcel and delivery problems, organize
      evidence, prepare complaints and understand the appropriate
      escalation channels.
    </p>
  </div>

  <div className="about-content-grid">

    <article className="about-info-card">
      <span className="about-card-icon">◎</span>
      <h3>Our Mission</h3>
      <p>
        To make consumer complaint documentation easier and help
        consumers understand their rights and available support channels.
      </p>

    </article>

    <article className="about-info-card">
      <span className="about-card-icon">✓</span>
      <h3>Our Vision</h3>
      <p>
        To build a transparent and accessible digital platform where
        consumers can organize their delivery-related complaints.
      </p>
    </article>

    <article className="about-info-card">
      <span className="about-card-icon">⌂</span>
      <h3>Who We Support</h3>
      <p>
        Consumers facing problems with e-commerce orders, courier
        services and India Post deliveries.
      </p>

    </article>

  </div>

  <div className="about-services">
    <h3>What You Can Do With ParcelRakshak</h3>

    <div className="about-service-list">

      <div>
        <span>01</span>
        <strong>Register Complaints</strong>
        <p>Record delivery delays, lost parcels, damaged packages and other problems.</p>
      </div>

      <div>
        <span>02</span>
        <strong>Organize Evidence</strong>
        <p>Keep complaint details, tracking references and supporting information organized.</p>
      </div>

      <div>
        <span>03</span>
        <strong>Understand Next Steps</strong>
        <p>Find information about appropriate company and official consumer grievance channels.</p>
      </div>

    </div>
  </div>

  <div className="about-disclaimer">
    <h3>Important Information</h3>
    <p>
      ParcelRakshak is an independent consumer-help project. It is
      not a government website and is not affiliated with any
      e-commerce company, courier service or India Post.
      Complaints are not automatically submitted to government
      portals unless an authorized integration is available.
    </p>
  </div>

</section>
      <footer><a className="brand footer-brand" href="#home"><span className="brand-mark">盾</span>Parcel<span>Rakshak</span></a><p>{t.footer}</p><small>© {new Date().getFullYear()} ParcelRakshak • Version 1.0 starter</small></footer>
    </div>
  );
}

export default function ParcelRakshakRoot() {
  const portal = new URLSearchParams(
    window.location.search
  ).get('portal');

  if (portal === 'company') {
    return <CompanyPortal />;
  }

  return <App />;
}
