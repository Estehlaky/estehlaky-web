import { useMemo } from 'react';
import { Navigate, RouterProvider, createBrowserRouter } from 'react-router-dom';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Notifications } from '@/features/updates/Notifications';
import { Planning } from '@/features/updates/Planning';
import { AppShell } from '@/components/layout/AppShell';
import { NotFound } from '@/components/layout/NotFound';
import { PublicOnly, RequireAuth } from '@/components/layout/RouteGuards';
import { AccountLayout } from '@/features/account/AccountLayout';
import { AdminLayout } from '@/features/admin/AdminLayout';
import { AuditTab } from '@/features/admin/AuditTab';
import { RolesTab } from '@/features/admin/RolesTab';
import { UsersTab } from '@/features/admin/UsersTab';
import { DevicesTab } from '@/features/account/DevicesTab';
import { ProfileTab } from '@/features/account/ProfileTab';
import { SecurityTab } from '@/features/account/SecurityTab';
import { MicrosoftCallbackPage } from '@/features/auth/MicrosoftCallbackPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { AnalyticsTab } from '@/features/electricity/AnalyticsTab';
import { AppliancesTab } from '@/features/electricity/AppliancesTab';
import { MeterLayout } from '@/features/electricity/MeterLayout';
import { MeterSettingsTab } from '@/features/electricity/MeterSettingsTab';
import { MetersTab } from '@/features/electricity/MetersTab';
import { ReadingsTab } from '@/features/electricity/ReadingsTab';
import { PricingTab } from '@/features/electricity/PricingTab';
import { RechargesTab } from '@/features/electricity/RechargesTab';
import { InvitationsTab } from '@/features/properties/InvitationsTab';
import { MembersTab } from '@/features/properties/MembersTab';
import { PropertiesPage } from '@/features/properties/PropertiesPage';
import { PropertyLayout } from '@/features/properties/PropertyLayout';
import { SettingsTab } from '@/features/properties/SettingsTab';
import { TariffsPage } from '@/features/tariffs/TariffsPage';
import { VolumeAnalyticsTab } from '@/features/volume/VolumeAnalyticsTab';
import { VolumeEstimate } from '@/features/volume/VolumeEstimate';
import { VolumeMeterLayout, VolumeMeterSettings, VolumeMetersPage } from '@/features/volume/VolumeMeters';
import { VolumeRecords } from '@/features/volume/VolumeRecords';

export function App() {
  // Created inside the component so it lives under the auth and query providers.
  const router = useMemo(
    () =>
      createBrowserRouter([
        {
          element: <PublicOnly />,
          children: [
            {
              element: <AuthLayout />,
              children: [
                { path: '/login', element: <LoginPage /> },
                { path: '/register', element: <RegisterPage /> },
                { path: '/forgot-password', element: <ForgotPasswordPage /> },
                { path: '/auth/callback/microsoft', element: <MicrosoftCallbackPage /> },
              ],
            },
          ],
        },
        {
          element: <RequireAuth />,
          children: [
            {
              element: <AppShell />,
              children: [
                { path: '/', element: <Navigate to="/properties" replace /> },
                { path: '/notifications', element: <Navigate to="/notifications/inbox" replace /> },
                { path: '/notifications/:tab', element: <Notifications /> },
                { path: '/planning', element: <Planning /> },
                { path: '/properties', element: <PropertiesPage /> },
                {
                  path: '/properties/:propertyId',
                  element: <PropertyLayout />,
                  children: [
                    { index: true, element: <Navigate to="members" replace /> },
                    { path: 'members', element: <MembersTab /> },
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
                { path: '/tariffs', element: <TariffsPage /> },
                {
                  path: '/admin',
                  element: <AdminLayout />,
                  children: [
                    { index: true, element: <Navigate to="roles" replace /> },
                    { path: 'roles', element: <RolesTab /> },
                    { path: 'users', element: <UsersTab /> },
                    { path: 'audit', element: <AuditTab /> },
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
              ],
            },
          ],
        },
        { path: '*', element: <NotFound /> },
      ]),
    [],
  );
  return <RouterProvider router={router} />;
}
