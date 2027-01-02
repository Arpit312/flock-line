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
import SupportPage from '@/app/support/page';
import { SupportBot } from '@/components/SupportBot';

export default function App() {
  return (
    <>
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
        <Route path="/support" element={<SupportPage />} />
        <Route path="*" element={<LandingPage />} />
      </Routes>
      <SupportBot />
    </>
  );
}
