import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { RequireCapability } from '@/components/layout/route-guards';
import { NotFoundPage } from '@/components/layout/status-pages';
import { GuestOnlyRoute } from '@/features/auth/components/guest-only-route';
import { ProtectedRoute } from '@/features/auth/components/protected-route';
import { LoginPage } from '@/features/auth/pages/login-page';
import { PasswordResetPage } from '@/features/auth/pages/password-reset-page';
import { AcceptInvitationPage } from '@/features/auth/pages/accept-invitation-page';
import { AccountSecurityPage } from '@/features/auth/pages/account-security-page';

const OverviewPage = lazy(() =>
  import('@/features/overview/pages/overview-page').then((module) => ({
    default: module.OverviewPage,
  })),
);
const EventsListPage = lazy(() =>
  import('@/features/events/pages/events-list-page').then((module) => ({
    default: module.EventsListPage,
  })),
);
const EventDetailPage = lazy(() =>
  import('@/features/events/pages/event-detail-page').then((module) => ({
    default: module.EventDetailPage,
  })),
);
const EventFormPage = lazy(() =>
  import('@/features/events/pages/event-form-page').then((module) => ({
    default: module.EventFormPage,
  })),
);
const ParticipantsListPage = lazy(() =>
  import('@/features/participants/pages/participants-list-page').then((module) => ({
    default: module.ParticipantsListPage,
  })),
);
const ParticipantDetailPage = lazy(() =>
  import('@/features/participants/pages/participant-detail-page').then((module) => ({
    default: module.ParticipantDetailPage,
  })),
);
const ParticipantFormPage = lazy(() =>
  import('@/features/participants/pages/participant-form-page').then((module) => ({
    default: module.ParticipantFormPage,
  })),
);
const RegistrationsListPage = lazy(() =>
  import('@/features/registrations/pages/registrations-list-page').then((module) => ({
    default: module.RegistrationsListPage,
  })),
);
const RegistrationCreatePage = lazy(() =>
  import('@/features/registrations/pages/registration-create-page').then((module) => ({
    default: module.RegistrationCreatePage,
  })),
);
const RegistrationDetailPage = lazy(() =>
  import('@/features/registrations/pages/registration-detail-page').then((module) => ({
    default: module.RegistrationDetailPage,
  })),
);
const PaymentsPage = lazy(() =>
  import('@/features/payments/pages/payments-page').then((module) => ({
    default: module.PaymentsPage,
  })),
);
const TransactionDetailPage = lazy(() =>
  import('@/features/payments/pages/transaction-detail-page').then((module) => ({
    default: module.TransactionDetailPage,
  })),
);
const RefundDetailPage = lazy(() =>
  import('@/features/payments/pages/refund-detail-page').then((module) => ({
    default: module.RefundDetailPage,
  })),
);
const CheckInsListPage = lazy(() =>
  import('@/features/check-ins/pages/check-ins-list-page').then((module) => ({
    default: module.CheckInsListPage,
  })),
);
const CheckInCreatePage = lazy(() =>
  import('@/features/check-ins/pages/check-in-create-page').then((module) => ({
    default: module.CheckInCreatePage,
  })),
);
const CheckInDetailPage = lazy(() =>
  import('@/features/check-ins/pages/check-in-detail-page').then((module) => ({
    default: module.CheckInDetailPage,
  })),
);
const ExhibitorsPage = lazy(() =>
  import('@/features/exhibitors/pages/exhibitors-page').then((module) => ({
    default: module.ExhibitorsPage,
  })),
);
const AnalyticsEventsPage = lazy(() =>
  import('@/features/analytics/pages/analytics-events-page').then((module) => ({
    default: module.AnalyticsEventsPage,
  })),
);
const AnalyticsRevenuePage = lazy(() =>
  import('@/features/analytics/pages/analytics-revenue-page').then((module) => ({
    default: module.AnalyticsRevenuePage,
  })),
);
const AnalyticsAudiencePage = lazy(() =>
  import('@/features/analytics/pages/analytics-audience-page').then((module) => ({
    default: module.AnalyticsAudiencePage,
  })),
);
const AnalyticsExhibitorsPage = lazy(() =>
  import('@/features/analytics/pages/analytics-exhibitors-page').then((module) => ({
    default: module.AnalyticsExhibitorsPage,
  })),
);
const AnalyticsAdvancedPage = lazy(() =>
  import('@/features/analytics/pages/analytics-advanced-page').then((module) => ({
    default: module.AnalyticsAdvancedPage,
  })),
);
const ReportsPage = lazy(() =>
  import('@/features/reports/pages/reports-page').then((module) => ({
    default: module.ReportsPage,
  })),
);
const ExportDetailPage = lazy(() =>
  import('@/features/reports/pages/export-detail-page').then((module) => ({
    default: module.ExportDetailPage,
  })),
);
const IngestionPage = lazy(() =>
  import('@/features/imports/pages/ingestion-page').then((module) => ({
    default: module.IngestionPage,
  })),
);
const ImportDetailPage = lazy(() =>
  import('@/features/imports/pages/import-detail-page').then((module) => ({
    default: module.ImportDetailPage,
  })),
);
const AdminMembersPage = lazy(() =>
  import('@/features/admin/pages/admin-members-page').then((module) => ({
    default: module.AdminMembersPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import('@/features/admin/pages/admin-settings-page').then((module) => ({
    default: module.AdminSettingsPage,
  })),
);
const AdminAuditPage = lazy(() =>
  import('@/features/admin/pages/admin-audit-page').then((module) => ({
    default: module.AdminAuditPage,
  })),
);
const AuditLogDetailPage = lazy(() =>
  import('@/features/admin/pages/audit-log-detail-page').then((module) => ({
    default: module.AuditLogDetailPage,
  })),
);

export function App() {
  return (
    <Routes>
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
      <Route path="/reset-password" element={<PasswordResetPage />} />
      <Route element={<GuestOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate replace to="/overview" />} />
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/events" element={<EventsListPage />} />
          <Route
            path="/events/new"
            element={
              <RequireCapability capability="events.manage">
                <EventFormPage />
              </RequireCapability>
            }
          />
          <Route path="/events/:eventId" element={<EventDetailPage />} />
          <Route
            path="/events/:eventId/edit"
            element={
              <RequireCapability capability="events.manage">
                <EventFormPage />
              </RequireCapability>
            }
          />
          <Route
            path="/participants"
            element={
              <RequireCapability capability="participants.view">
                <ParticipantsListPage />
              </RequireCapability>
            }
          />
          <Route
            path="/participants/new"
            element={
              <RequireCapability capability="participants.write">
                <ParticipantFormPage />
              </RequireCapability>
            }
          />
          <Route
            path="/participants/:participantId"
            element={
              <RequireCapability capability="participants.view">
                <ParticipantDetailPage />
              </RequireCapability>
            }
          />
          <Route
            path="/participants/:participantId/edit"
            element={
              <RequireCapability capability="participants.write">
                <ParticipantFormPage />
              </RequireCapability>
            }
          />
          <Route
            path="/registrations"
            element={
              <RequireCapability capability="registrations.view">
                <RegistrationsListPage />
              </RequireCapability>
            }
          />
          <Route
            path="/registrations/new"
            element={
              <RequireCapability capability="registrations.write">
                <RegistrationCreatePage />
              </RequireCapability>
            }
          />
          <Route
            path="/registrations/:registrationId"
            element={
              <RequireCapability capability="registrations.view">
                <RegistrationDetailPage />
              </RequireCapability>
            }
          />
          <Route
            path="/payments"
            element={
              <RequireCapability capability="payments.view">
                <PaymentsPage />
              </RequireCapability>
            }
          />
          <Route
            path="/payments/refunds/:refundId"
            element={
              <RequireCapability capability="payments.view">
                <RefundDetailPage />
              </RequireCapability>
            }
          />
          <Route
            path="/payments/:transactionId"
            element={
              <RequireCapability capability="payments.view">
                <TransactionDetailPage />
              </RequireCapability>
            }
          />
          <Route
            path="/check-ins"
            element={
              <RequireCapability capability="checkins.view">
                <CheckInsListPage />
              </RequireCapability>
            }
          />
          <Route
            path="/check-ins/new"
            element={
              <RequireCapability capability="checkins.write">
                <CheckInCreatePage />
              </RequireCapability>
            }
          />
          <Route
            path="/check-ins/:checkInId"
            element={
              <RequireCapability capability="checkins.view">
                <CheckInDetailPage />
              </RequireCapability>
            }
          />
          <Route
            path="/exhibitors"
            element={
              <RequireCapability capability="exhibitors.view">
                <ExhibitorsPage />
              </RequireCapability>
            }
          />
          <Route
            path="/analytics/events"
            element={
              <RequireCapability capability="analytics.view">
                <AnalyticsEventsPage />
              </RequireCapability>
            }
          />
          <Route
            path="/analytics/revenue"
            element={
              <RequireCapability capability="analytics.view">
                <AnalyticsRevenuePage />
              </RequireCapability>
            }
          />
          <Route
            path="/analytics/audience"
            element={
              <RequireCapability capability="analytics.view">
                <AnalyticsAudiencePage />
              </RequireCapability>
            }
          />
          <Route
            path="/analytics/exhibitors"
            element={
              <RequireCapability capability="analytics.view">
                <AnalyticsExhibitorsPage />
              </RequireCapability>
            }
          />
          <Route
            path="/analytics/advanced"
            element={
              <RequireCapability capability="analytics.advanced">
                <AnalyticsAdvancedPage />
              </RequireCapability>
            }
          />
          <Route
            path="/ingestion"
            element={
              <RequireCapability capability="imports.view">
                <IngestionPage />
              </RequireCapability>
            }
          />
          <Route
            path="/ingestion/:importId"
            element={
              <RequireCapability capability="imports.view">
                <ImportDetailPage />
              </RequireCapability>
            }
          />
          <Route
            path="/reports"
            element={
              <RequireCapability capability="reports.view">
                <ReportsPage />
              </RequireCapability>
            }
          />
          <Route
            path="/reports/:exportId"
            element={
              <RequireCapability capability="reports.view">
                <ExportDetailPage />
              </RequireCapability>
            }
          />
          <Route
            path="/admin/members"
            element={
              <RequireCapability capability="admin.members">
                <AdminMembersPage />
              </RequireCapability>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <RequireCapability capability="admin.settings">
                <AdminSettingsPage />
              </RequireCapability>
            }
          />
          <Route
            path="/admin/audit"
            element={
              <RequireCapability capability="admin.audit">
                <AdminAuditPage />
              </RequireCapability>
            }
          />
          <Route
            path="/admin/audit/:auditLogId"
            element={
              <RequireCapability capability="admin.audit">
                <AuditLogDetailPage />
              </RequireCapability>
            }
          />
          <Route path="/settings/security" element={<AccountSecurityPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
