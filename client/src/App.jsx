import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import ErrorBoundary from './components/common/error-boundary.jsx';
import MarketingLayout from './components/layout/MarketingLayout.jsx';
import WorkspaceLayout from './components/layout/WorkspaceLayout.jsx';
import IntakePage from './pages/workspace/IntakePage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import ModelRouterPage from './pages/workspace/ModelRouterPage.jsx';
import NewAnalysisPage from './pages/workspace/NewAnalysisPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import OverviewPage from './pages/workspace/OverviewPage.jsx';
import PricingPage from './pages/workspace/PricingPage.jsx';
import ReportsPage from './pages/workspace/ReportsPage.jsx';
import ReviewPage from './pages/workspace/ReviewPage.jsx';
import SettingsPage from './pages/workspace/SettingsPage.jsx';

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

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route element={<MarketingLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route element={<WorkspaceLayout />}>
          <Route path="/app" element={<OverviewPage />} />
          <Route path="/app/new" element={<NewAnalysisPage />} />
          <Route path="/app/new/describe" element={<IntakePage />} />
          <Route path="/app/review" element={<ReviewPage />} />
          <Route path="/app/reports" element={<ReportsPage />} />
          <Route path="/app/router" element={<ModelRouterPage />} />
          <Route path="/app/pricing" element={<PricingPage />} />
          <Route path="/app/settings" element={<SettingsPage />} />
          <Route
            path="/report/:publicId"
            element={
              <Suspense fallback={<PageLoading />}>
                <ReportDashboardPage />
              </Suspense>
            }
          />
        </Route>

        <Route
          path="/share/:publicId"
          element={
            <Suspense fallback={<PageLoading />}>
              <PublicReportPage />
            </Suspense>
          }
        />

        <Route path="/workload" element={<Navigate to="/app/new" replace />} />
        <Route path="/intake" element={<Navigate to="/app/new/describe" replace />} />
        <Route path="/review" element={<Navigate to="/app/review" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}
