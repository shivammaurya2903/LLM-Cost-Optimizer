import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import ErrorBoundary from './components/common/error-boundary.jsx';
import MarketingLayout from './components/layout/MarketingLayout.jsx';
import WorkspaceLayout from './components/layout/WorkspaceLayout.jsx';
import LandingPage from './pages/LandingPage.jsx';
import NewAnalysisPage from './pages/workspace/NewAnalysisPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

// Route-level splitting keeps the initial bundle small for secondary workspace
// pages; the landing page and New Analysis page stay in the initial bundle so
// both primary journeys paint without a lazy-chunk waterfall.
const IntakePage = lazy(() => import('./pages/workspace/IntakePage.jsx'));
const ModelRouterPage = lazy(() => import('./pages/workspace/ModelRouterPage.jsx'));
const OverviewPage = lazy(() => import('./pages/workspace/OverviewPage.jsx'));
const PricingPage = lazy(() => import('./pages/workspace/PricingPage.jsx'));
const ReportsPage = lazy(() => import('./pages/workspace/ReportsPage.jsx'));
const ReviewPage = lazy(() => import('./pages/workspace/ReviewPage.jsx'));
const SettingsPage = lazy(() => import('./pages/workspace/SettingsPage.jsx'));
const PublicReportPage = lazy(() => import('./pages/report/PublicReportPage.jsx'));
const ReportDashboardPage = lazy(() => import('./pages/report/ReportDashboardPage.jsx'));

function PageLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6" aria-busy="true">
      <div className="h-4 w-32 animate-pulse rounded bg-muted" />
      <div className="mt-4 h-9 w-2/3 animate-pulse rounded bg-muted" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-24 animate-pulse rounded-xl bg-muted/60" />
        ))}
      </div>
    </div>
  );
}

/** @param {{ children: React.ReactNode }} props */
function LazyPage({ children }) {
  return <Suspense fallback={<PageLoading />}>{children}</Suspense>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route element={<MarketingLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route element={<WorkspaceLayout />}>
          <Route
            path="/app"
            element={
              <LazyPage>
                <OverviewPage />
              </LazyPage>
            }
          />
          <Route path="/app/new" element={<NewAnalysisPage />} />
          <Route
            path="/app/new/describe"
            element={
              <LazyPage>
                <IntakePage />
              </LazyPage>
            }
          />
          <Route
            path="/app/review"
            element={
              <LazyPage>
                <ReviewPage />
              </LazyPage>
            }
          />
          <Route
            path="/app/reports"
            element={
              <LazyPage>
                <ReportsPage />
              </LazyPage>
            }
          />
          <Route
            path="/app/router"
            element={
              <LazyPage>
                <ModelRouterPage />
              </LazyPage>
            }
          />
          <Route
            path="/app/pricing"
            element={
              <LazyPage>
                <PricingPage />
              </LazyPage>
            }
          />
          <Route
            path="/app/settings"
            element={
              <LazyPage>
                <SettingsPage />
              </LazyPage>
            }
          />
          <Route
            path="/report/:publicId"
            element={
              <LazyPage>
                <ReportDashboardPage />
              </LazyPage>
            }
          />
        </Route>

        <Route
          path="/share/:publicId"
          element={
            <LazyPage>
              <PublicReportPage />
            </LazyPage>
          }
        />

        <Route path="/workload" element={<Navigate to="/app/new" replace />} />
        <Route path="/intake" element={<Navigate to="/app/new/describe" replace />} />
        <Route path="/review" element={<Navigate to="/app/review" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}
