import { lazy, loadPage } from '@/api/pageLoad';
import { useMemo } from 'react';
import { Navigate, RouterProvider, createBrowserRouter, type RouteObject } from 'react-router-dom';
import { RouteFailure } from '@/components/layout/ConnectionStatus';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { NotFound } from '@/components/layout/NotFound';
import { PublicOnly, RequireAuth, Splash } from '@/components/layout/RouteGuards';

const PropertyOverview = lazy(() => import('@/features/dashboard/PropertyOverview').then(m => ({default:m.PropertyOverview})));
const AllMeters = lazy(() => import('@/features/dashboard/MeterCards').then(m => ({default:m.AllMeters})));
const Analytics = lazy(() => import('@/features/dashboard/Analytics').then(m => ({default:m.Analytics})));
const AppShell = lazy(() => import('@/components/layout/AppShell').then(m => ({ default: m.AppShell })));
const MicrosoftCallbackPage = lazy(() => import('@/features/auth/MicrosoftCallbackPage').then(m => ({ default: m.MicrosoftCallbackPage })));
const ForgotPasswordPage = lazy(() => import('@/features/auth/ForgotPasswordPage').then(m => ({ default: m.ForgotPasswordPage })));
const RegisterPage = lazy(() => import('@/features/auth/RegisterPage').then(m => ({ default: m.RegisterPage })));
const PropertiesPage = lazy(() => import('@/features/properties/PropertiesPage').then(m => ({ default: m.PropertiesPage })));
const Notifications = lazy(() => import('@/features/updates/Notifications').then(m => ({ default: m.Notifications })));
const Planning = lazy(() => import('@/features/updates/Planning').then(m => ({ default: m.Planning })));
const AccountLayout = lazy(() => import('@/features/account/AccountLayout').then(m => ({ default: m.AccountLayout })));
const AdminLayout = lazy(() => import('@/features/admin/AdminLayout').then(m => ({ default: m.AdminLayout })));
const SystemDatabasePage = lazy(() => import('@/features/admin/SystemDatabasePage').then(m => ({ default: m.SystemDatabasePage })));
const CacheTab = lazy(() => import('@/features/admin/CacheTab').then(m => ({ default: m.CacheTab })));
const AuditTab = lazy(() => import('@/features/admin/AuditTab').then(m => ({ default: m.AuditTab })));
const RolesTab = lazy(() => import('@/features/admin/RolesTab').then(m => ({ default: m.RolesTab })));
const UsersTab = lazy(() => import('@/features/admin/UsersTab').then(m => ({ default: m.UsersTab })));
const DevicesTab = lazy(() => import('@/features/account/DevicesTab').then(m => ({ default: m.DevicesTab })));
const ProfileTab = lazy(() => import('@/features/account/ProfileTab').then(m => ({ default: m.ProfileTab })));
const SecurityTab = lazy(() => import('@/features/account/SecurityTab').then(m => ({ default: m.SecurityTab })));
const AnalyticsTab = lazy(() => import('@/features/electricity/AnalyticsTab').then(m => ({ default: m.AnalyticsTab })));
const AppliancesTab = lazy(() => import('@/features/electricity/AppliancesTab').then(m => ({ default: m.AppliancesTab })));
const MeterLayout = lazy(() => import('@/features/electricity/MeterLayout').then(m => ({ default: m.MeterLayout })));
const MeterSettingsTab = lazy(() => import('@/features/electricity/MeterSettingsTab').then(m => ({ default: m.MeterSettingsTab })));
const MetersTab = lazy(() => import('@/features/electricity/MetersTab').then(m => ({ default: m.MetersTab })));
const ReadingsTab = lazy(() => import('@/features/electricity/ReadingsTab').then(m => ({ default: m.ReadingsTab })));
const PricingTab = lazy(() => import('@/features/electricity/PricingTab').then(m => ({ default: m.PricingTab })));
const RechargesTab = lazy(() => import('@/features/electricity/RechargesTab').then(m => ({ default: m.RechargesTab })));
const InvitationsTab = lazy(() => import('@/features/properties/InvitationsTab').then(m => ({ default: m.InvitationsTab })));
const MessagesPage = lazy(() => import('@/features/chat/MessagesPage').then(m => ({ default: m.MessagesPage })));
const ChatTab = lazy(() => import('@/features/properties/ChatTab').then(m => ({ default: m.ChatTab })));
const MembersTab = lazy(() => import('@/features/properties/MembersTab').then(m => ({ default: m.MembersTab })));
const PropertyLayout = lazy(() => import('@/features/properties/PropertyLayout').then(m => ({ default: m.PropertyLayout })));
const SettingsTab = lazy(() => import('@/features/properties/SettingsTab').then(m => ({ default: m.SettingsTab })));
const TariffsPage = lazy(() => import('@/features/tariffs/TariffsPage').then(m => ({ default: m.TariffsPage })));
const VolumeAnalyticsTab = lazy(() => import('@/features/volume/VolumeAnalyticsTab').then(m => ({ default: m.VolumeAnalyticsTab })));
const VolumeEstimate = lazy(() => import('@/features/volume/VolumeEstimate').then(m => ({ default: m.VolumeEstimate })));
const VolumeMeterLayout = lazy(() => import('@/features/volume/VolumeMeters').then(m => ({ default: m.VolumeMeterLayout })));
const VolumeMeterSettings = lazy(() => import('@/features/volume/VolumeMeters').then(m => ({ default: m.VolumeMeterSettings })));
const VolumeMetersPage = lazy(() => import('@/features/volume/VolumeMeters').then(m => ({ default: m.VolumeMetersPage })));
const VolumeRecords = lazy(() => import('@/features/volume/VolumeRecords').then(m => ({ default: m.VolumeRecords })));

// Keep the shell and its cached notification preview usable when a route chunk cannot load.
const withPageRecovery = (children: RouteObject[]): RouteObject[] => [
  { errorElement: <RouteFailure />, children },
];

export function App() {
  // Created inside the component so it lives under the auth and query providers.
  const router = useMemo(
    () =>
      createBrowserRouter([
        {
          element: <PublicOnly />,
          hydrateFallbackElement: <Splash />,
          errorElement: <RouteFailure />,
          children: [
            {
              element: <AuthLayout />,
              children: [
                {
                  path: '/login',
                  lazy: () => loadPage(async () => ({ Component: (await import('@/features/auth/LoginPage')).LoginPage })),
                },
                { path: '/register', element: <RegisterPage /> },
                { path: '/forgot-password', element: <ForgotPasswordPage /> },
                { path: '/auth/callback/microsoft', element: <MicrosoftCallbackPage /> },
              ],
            },
          ],
        },
        {
          element: <RequireAuth />,
          errorElement: <RouteFailure />,
          children: [
            {
              element: <AppShell />,
              children: withPageRecovery([
                { path: '/', element: <Navigate to="/properties" replace /> },
                { path: '/notifications', element: <Navigate to="/notifications/inbox" replace /> },
                { path: '/notifications/:tab', element: <Notifications /> },
                { path: '/messages/:roomId?', element: <MessagesPage /> },
                { path: '/planning', element: <Planning /> },
                { path: '/properties', element: <PropertiesPage /> },
                { path: '/homes', element: <PropertiesPage directory /> },
                { path: '/analytics', element: <Analytics /> },
                { path: '/utilities/:utility', element: <AllMeters /> },
                {
                  path: '/properties/:propertyId',
                  element: <PropertyLayout />,
                  children: [
                    { index: true, element: <Navigate to="overview" replace /> },
                    { path: 'overview', element: <PropertyOverview /> },
                    { path: 'members', element: <MembersTab /> },
                    { path: 'chat', element: <ChatTab /> },
                    { path: 'invitations', element: <InvitationsTab /> },
                    {
                      path: 'electricity',
                      children: [
                        { index: true, element: <MetersTab /> },
                        {
                          path: ':meterId',
                          element: <MeterLayout />,
                          children: [
                            { index: true, element: <Navigate to="readings" replace /> },
                            { path: 'readings', element: <ReadingsTab /> },
                            { path: 'recharges', element: <RechargesTab /> },
                            { path: 'appliances', element: <AppliancesTab /> },
                            { path: 'analytics', element: <AnalyticsTab /> },
                            { path: 'pricing', element: <PricingTab /> },
                            { path: 'settings', element: <MeterSettingsTab /> },
                          ],
                        },
                      ],
                    },
                    ...(['water', 'gas'] as const).map((utility) => ({
                      path: utility,
                      children: [
                        { index: true as const, element: <VolumeMetersPage key={utility} utility={utility} /> },
                        {
                          path: ':meterId',
                          element: <VolumeMeterLayout key={utility} utility={utility} />,
                          children: [
                            { index: true as const, element: <Navigate to="readings" replace /> },
                            { path: 'readings', element: <VolumeRecords key="readings" kind="readings" /> },
                            { path: 'recharges', element: <VolumeRecords key="recharges" kind="recharges" /> },
                            { path: 'analytics', element: <VolumeAnalyticsTab /> },
                            { path: 'pricing', element: <VolumeEstimate /> },
                            { path: 'settings', element: <VolumeMeterSettings /> },
                          ],
                        },
                      ],
                    })),
                    { path: 'settings', element: <SettingsTab /> },
                  ],
                },
                { path: '/system/database', element: <SystemDatabasePage /> },
                { path: '/tariffs', element: <TariffsPage /> },
                {
                  path: '/admin',
                  element: <AdminLayout />,
                  children: [
                    { index: true, element: <Navigate to="roles" replace /> },
                    { path: 'roles', element: <RolesTab /> },
                    { path: 'users', element: <UsersTab /> },
                    { path: 'audit', element: <AuditTab /> },
                    { path: 'cache', element: <CacheTab /> },
                  ],
                },
                {
                  path: '/account',
                  element: <AccountLayout />,
                  children: [
                    { index: true, element: <Navigate to="profile" replace /> },
                    { path: 'profile', element: <ProfileTab /> },
                    { path: 'security', element: <SecurityTab /> },
                    { path: 'devices', element: <DevicesTab /> },
                  ],
                },
              ]),
            },
          ],
        },
        { path: '*', element: <NotFound /> },
      ]),
    [],
  );
  return <RouterProvider router={router} />;
}
