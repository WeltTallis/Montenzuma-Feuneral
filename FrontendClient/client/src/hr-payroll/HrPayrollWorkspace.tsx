import React, { lazy, Suspense } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  BadgePercent,
  CalendarDays,
  FileBarChart,
  Gift,
  LayoutDashboard,
  ReceiptText,
  WalletCards,
  Users,
} from 'lucide-react';
import { useAuth as useRestPointAuth } from '../utils/context/AuthContext.jsx';
import { hasSession } from '../utils/globalAuth.js';
import { AppProviders } from './contexts';
import { mapRestPointRole } from './contexts/AuthContext';
import type { AppRole } from './lib/auth';
import './styles/integration.css';

const AdminEmployees = lazy(() => import('@hr/pages/admin/EmployeesPage'));
const AdminTaxCalculator = lazy(() => import('@hr/pages/admin/TaxCalculatorPage'));
const HRCalendar = lazy(() => import('@hr/pages/admin/HRCalendarPage'));
const AdminDashboard = lazy(() => import('@hr/pages/admin/DashboardPage'));
const PartnerDashboard = lazy(() => import('@hr/pages/partner/DashboardPage'));
const PayrollServices = lazy(() => import('@hr/pages/admin/PayrollServicesPage'));
const PartnerEmployees = lazy(() => import('@hr/pages/partner/EmployeesPage'));
const EmployeeRouter = lazy(() => import('@hr/pages/employee/EmployeeRouter'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});

const ROLE_NAV: Partial<Record<AppRole, Array<{ label: string; path: string }>>> = {
  admin: [
    { label: 'Overview', path: 'dashboard' },
    { label: 'Calendar & attendance', path: 'calendar' },
    { label: 'Employees', path: 'employees' },
    { label: 'Allowances', path: 'allowances' },
    { label: 'Benefits', path: 'benefits' },
    { label: 'Payroll', path: 'payroll' },
    { label: 'Reports', path: 'reports' },
    { label: 'Payroll taxes', path: 'taxes' },
  ],
  partner: [
    { label: 'Overview', path: 'dashboard' },
    { label: 'Calendar & attendance', path: 'calendar' },
    { label: 'Employees', path: 'employees' },
    { label: 'Allowances', path: 'allowances' },
    { label: 'Benefits', path: 'benefits' },
    { label: 'Payroll', path: 'payroll' },
    { label: 'Reports', path: 'reports' },
  ],
  employee: [{ label: 'My payslips', path: 'dashboard' }],
  adv_partner: [],
};

const PageLoading = () => (
  <div className="hr-payroll-loading" role="status" aria-live="polite">
    <span className="hr-payroll-loading-spinner" aria-hidden="true" />
    <span>Loading HR workspace…</span>
  </div>
);

const AdminRoutes = () => (
  <Routes>
    <Route index element={<Navigate to="dashboard" replace />} />
    <Route path="dashboard" element={<AdminDashboard />} />
    <Route path="calendar" element={<HRCalendar />} />
    <Route path="employees" element={<AdminEmployees />} />
    <Route path="allowances" element={<PayrollServices section="allowances" />} />
    <Route path="benefits" element={<PayrollServices section="benefits" />} />
    <Route path="payroll" element={<PayrollServices section="payroll" />} />
    <Route path="reports" element={<PayrollServices section="reports" />} />
    <Route path="taxes" element={<AdminTaxCalculator />} />
    <Route path="*" element={<Navigate to="dashboard" replace />} />
  </Routes>
);

const PartnerRoutes = () => (
  <Routes>
    <Route index element={<Navigate to="dashboard" replace />} />
    <Route path="dashboard" element={<PartnerDashboard />} />
    <Route path="calendar" element={<HRCalendar />} />
    <Route path="employees" element={<PartnerEmployees />} />
    <Route path="allowances" element={<PayrollServices section="allowances" />} />
    <Route path="benefits" element={<PayrollServices section="benefits" />} />
    <Route path="payroll" element={<PayrollServices section="payroll" />} />
    <Route path="reports" element={<PayrollServices section="reports" />} />
    <Route path="*" element={<Navigate to="dashboard" replace />} />
  </Routes>
);

const PayrollRoutes = ({ role }: { role: AppRole }) => {
  if (role === 'admin') return <AdminRoutes />;
  if (role === 'partner') return <PartnerRoutes />;
  if (role === 'employee') {
    return (
      <Routes>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard/*" element={<EmployeeRouter />} />
        <Route path="*" element={<Navigate to="dashboard" replace />} />
      </Routes>
    );
  }
  return <div className="rounded-lg border border-slate-200 bg-white p-6 text-slate-700">This RestPoint role is not mapped to an HR workspace.</div>;
};

const HrPayrollWorkspace = () => {
  const { user, loading } = useRestPointAuth();
  const { slug } = useParams();
  const mappedRole = mapRestPointRole(user?.role);
  const role = mappedRole === 'accountant' ? null : mappedRole;

  React.useEffect(() => {
    const root = document.documentElement;
    root.classList.add('hr-payroll-active');
    if (role === 'admin') root.classList.add('admin-route-active');
    if (role === 'partner') root.classList.add('partner-route-active');
    return () => {
      root.classList.remove('hr-payroll-active', 'admin-route-active', 'partner-route-active');
    };
  }, [role]);

  if (loading) return <PageLoading />;
  if (!hasSession() || !role) {
    return (
      <section className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col justify-center bg-white px-4 py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm sm:p-8">
          <h1 className="text-lg font-semibold">HR access is unavailable</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Sign in through RestPoint with an authorized tenant role to access HR &amp; Payroll.
          </p>
        </div>
      </section>
    );
  }

  const navItems = ROLE_NAV[role] || [];
  const navIcons: Record<string, React.ElementType> = {
    dashboard: LayoutDashboard,
    calendar: CalendarDays,
    employees: Users,
    allowances: BadgePercent,
    benefits: Gift,
    payroll: WalletCards,
    reports: FileBarChart,
    taxes: ReceiptText,
  };

  return (
    <QueryClientProvider client={queryClient}>
      <AppProviders>
        <section
          className="hr-payroll-workspace min-w-0 px-3 py-4 sm:px-4 sm:py-5"
          data-hr-payroll=""
          data-admin-ui={role === 'admin' ? '' : undefined}
          data-partner-ui={role === 'partner' ? '' : undefined}
        >
          <div className="hr-payroll-shell mx-auto w-full">
            <header className="hr-payroll-header">
              <div className="hr-payroll-heading">
                <span className="hr-payroll-brand-mark">
                  <Users size={18} aria-hidden="true" />
                </span>
                <div>
                  <Link to={`/${slug}/hr`} className="hr-payroll-eyebrow">
                    RestPoint HR
                  </Link>
                  <h1>HR &amp; Payroll</h1>
                </div>
              </div>
              <span className="hr-payroll-role">
                {role === 'admin' ? 'Administrator workspace' : 'Partner workspace'}
              </span>
            </header>

            <nav aria-label="HR and payroll" className="hr-payroll-nav">
              {navItems.map((item) => {
                const Icon = navIcons[item.path] || LayoutDashboard;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={({ isActive }) =>
                      `hr-payroll-nav-item${isActive ? ' active' : ''}`
                    }
                  >
                    <Icon size={17} aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="hr-payroll-content">
              <Suspense fallback={<PageLoading />}>
                <PayrollRoutes role={role} />
              </Suspense>
            </div>
          </div>
        </section>
      </AppProviders>
    </QueryClientProvider>
  );
};

export default HrPayrollWorkspace;
