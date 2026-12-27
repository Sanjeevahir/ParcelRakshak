import { lazy, Suspense } from 'react';

// Reusable loading component
function ModuleLoader({ title, sectionId }) {
  return (
    <section
      id={sectionId}
      className="content-section"
      role="status"
      aria-live="polite"
      style={{
        minHeight: 120,
        padding: 24
      }}
    >
      <p>Loading {title}...</p>
    </section>
  );
}

// Reusable lazy loading wrapper
function createLazyModule(
  importModule,
  title,
  sectionId
) {
  const LazyComponent = lazy(importModule);

  return function LazyModule(props) {
    return (
      <Suspense
        fallback={
          <ModuleLoader
            title={title}
            sectionId={sectionId}
          />
        }
      >
        <LazyComponent {...props} />
      </Suspense>
    );
  };
}

// Advanced admin analytics
export const AnalyticsDashboard = createLazyModule(
  () => import('./AnalyticsDashboard'),
  'Admin Analytics',
  'admin-analytics'
);

// Company performance analytics
export const CompanyPerformance = createLazyModule(
  () => import('./CompanyPerformance'),
  'Company Performance',
  'company-performance'
);

// Service reliability reports
export const ServiceReliability = createLazyModule(
  () => import('./ServiceReliability'),
  'Service Reliability',
  'service-reliability'
);

// Excel and CSV analytics export
export const AnalyticsExport = createLazyModule(
  () => import('./AnalyticsExport'),
  'Analytics Export',
  'analytics-export'
);

// Complaint PDF and evidence reports
export const ComplaintReports = createLazyModule(
  () => import('./ComplaintReports'),
  'Complaint Reports',
  'complaint-reports'
);

// Separate company dashboard
export const CompanyPortal = createLazyModule(
  () => import('./CompanyPortal'),
  'Company Portal'
);