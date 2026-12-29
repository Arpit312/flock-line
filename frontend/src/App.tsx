import React, { Component, Suspense, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';

const loadLanding = () => import('@/app/page');
const loadLogin = () => import('@/app/login/page');
const loadOnboarding = () => import('@/app/onboarding/page');
const loadDashboard = () => import('@/app/dashboard/page');
const loadSheds = () => import('@/app/sheds/page');
const loadBatches = () => import('@/app/batches/page');
const loadDevices = () => import('@/app/devices/page');
const loadAlerts = () => import('@/app/alerts/page');
const loadLogs = () => import('@/app/logs/page');
const loadProfiles = () => import('@/app/profiles/page');
const loadReports = () => import('@/app/reports/page');
const loadSettings = () => import('@/app/settings/page');

const LandingPage = React.lazy(loadLanding);
const LoginPage = React.lazy(loadLogin);
const OnboardingPage = React.lazy(loadOnboarding);
const DashboardPage = React.lazy(loadDashboard);
const ShedsPage = React.lazy(loadSheds);
const BatchesPage = React.lazy(loadBatches);
const DevicesPage = React.lazy(loadDevices);
const AlertsPage = React.lazy(loadAlerts);
const LogsPage = React.lazy(loadLogs);
const ProfilesPage = React.lazy(loadProfiles);
const ReportsPage = React.lazy(loadReports);
const SettingsPage = React.lazy(loadSettings);

function RouteFallback() {
  return (
    <div className="min-h-screen w-full bg-page flex items-center justify-center">
      <div className="flex items-center gap-2.5 text-sm font-medium text-muted">
        <span className="w-4 h-4 rounded-full border-2 border-shell/25 border-t-shell animate-spin" />
        <span>Loading FlockLine…</span>
      </div>
    </div>
  );
}

class RouteErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message ?? 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-page flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-[18px] bg-surface border border-line p-6 text-center space-y-3">
            <h2 className="font-display text-xl font-semibold text-ink">Page failed to load</h2>
            <p className="text-sm text-muted">A newer version of FlockLine may have been deployed. Refresh to continue.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-[10px] bg-primary text-on-shell text-sm font-medium cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  useEffect(() => {
    const warm = () => {
      void Promise.allSettled([
        loadDashboard(),
        loadSheds(),
        loadBatches(),
        loadLogs(),
        loadAlerts(),
        loadDevices(),
        loadProfiles(),
        loadReports(),
        loadSettings(),
      ]);
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(warm, { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warm, 800);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <RouteErrorBoundary>
      <Suspense fallback={<RouteFallback />}>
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
          <Route path="*" element={<LandingPage />} />
        </Routes>
      </Suspense>
    </RouteErrorBoundary>
  );
}
