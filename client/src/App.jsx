import { Route, Routes } from 'react-router-dom';

import Layout from './components/Layout.jsx';
import IntakePage from './pages/IntakePage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ReportPage from './pages/ReportPage.jsx';
import WorkloadPage from './pages/WorkloadPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/workload" element={<WorkloadPage />} />
        <Route path="/intake" element={<IntakePage />} />
        <Route path="/report/:publicId" element={<ReportPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
