import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLoginPage from '@/pages/LoginPage';
import OverviewPage from '@/pages/OverviewPage';
import OrganisationsPage from '@/pages/OrganisationsPage';
import UsersPage from '@/pages/UsersPage';
import DevicesPage from '@/pages/DevicesPage';
import ProfilesPage from '@/pages/ProfilesPage';
import AuditPage from '@/pages/AuditPage';
import SupportPage from '@/pages/SupportPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AdminLoginPage />} />
      <Route path="/" element={<OverviewPage />} />
      <Route path="/organisations" element={<OrganisationsPage />} />
      <Route path="/users" element={<UsersPage />} />
      <Route path="/devices" element={<DevicesPage />} />
      <Route path="/profiles" element={<ProfilesPage />} />
      <Route path="/audit" element={<AuditPage />} />
      <Route path="/support" element={<SupportPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
