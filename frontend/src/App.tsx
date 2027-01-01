import { Route, Routes } from 'react-router-dom';
import LandingPage from '@/app/page';
import LoginPage from '@/app/login/page';
import OnboardingPage from '@/app/onboarding/page';
import DashboardPage from '@/app/dashboard/page';
import ShedsPage from '@/app/sheds/page';
import BatchesPage from '@/app/batches/page';
import DevicesPage from '@/app/devices/page';
import AlertsPage from '@/app/alerts/page';
import LogsPage from '@/app/logs/page';
import ProfilesPage from '@/app/profiles/page';
import ReportsPage from '@/app/reports/page';
import SettingsPage from '@/app/settings/page';
import AdminOverviewPage from '@/app/admin/page';
import AdminLoginPage from '@/app/admin/login/page';
import AdminOrganisationsPage from '@/app/admin/organisations/page';
import AdminUsersPage from '@/app/admin/users/page';
import AdminDevicesPage from '@/app/admin/devices/page';
import AdminProfilesPage from '@/app/admin/profiles/page';
import AdminAuditPage from '@/app/admin/audit/page';
import AdminSupportPage from '@/app/admin/support/page';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/sheds" element={<ShedsPage />} />
      <Route path="/batches" element={<BatchesPage />} />
      <Route path="/devices" element={<DevicesPage />} />
      <Route path="/alerts" element={<AlertsPage />} />
      <Route path="/logs" element={<LogsPage />} />
      <Route path="/profiles" element={<ProfilesPage />} />
      <Route path="/reports" element={<ReportsPage />} />
      <Route path="/settings" element={<SettingsPage />} />

      {/* Separate Platform Admin Panel */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<AdminOverviewPage />} />
      <Route path="/admin/organisations" element={<AdminOrganisationsPage />} />
      <Route path="/admin/users" element={<AdminUsersPage />} />
      <Route path="/admin/devices" element={<AdminDevicesPage />} />
      <Route path="/admin/profiles" element={<AdminProfilesPage />} />
      <Route path="/admin/audit" element={<AdminAuditPage />} />
      <Route path="/admin/support" element={<AdminSupportPage />} />

      <Route path="*" element={<LandingPage />} />
    </Routes>
  );
}
