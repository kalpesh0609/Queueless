import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueueProvider } from './store/QueueContext';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { RegisterOrgPage } from './pages/RegisterOrgPage';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { StaffDashboard } from './pages/StaffDashboard';
import { OrgAdminDashboard } from './pages/OrgAdminDashboard';
import { SuperAdminDashboard } from './pages/SuperAdminDashboard';
import { PublicDisplayScreen } from './pages/PublicDisplayScreen';
import { QrJoinPage } from './pages/QrJoinPage';

export default function App() {
  return (
    <QueueProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/register-organisation" element={<RegisterOrgPage />} />
          <Route path="/customer" element={<CustomerDashboard />} />
          <Route path="/staff" element={<StaffDashboard />} />
          <Route path="/org-admin" element={<OrgAdminDashboard />} />
          <Route path="/super-admin" element={<SuperAdminDashboard />} />
          <Route path="/display" element={<PublicDisplayScreen />} />
          <Route path="/join/:qrCode" element={<QrJoinPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueueProvider>
  );
}
