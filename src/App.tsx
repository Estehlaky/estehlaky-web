import { useMemo } from 'react';
import { Navigate, RouterProvider, createBrowserRouter } from 'react-router-dom';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { AppShell } from '@/components/layout/AppShell';
import { NotFound } from '@/components/layout/NotFound';
import { PublicOnly, RequireAuth } from '@/components/layout/RouteGuards';
import { AccountLayout } from '@/features/account/AccountLayout';
import { DevicesTab } from '@/features/account/DevicesTab';
import { ProfileTab } from '@/features/account/ProfileTab';
import { SecurityTab } from '@/features/account/SecurityTab';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { AppliancesTab } from '@/features/electricity/AppliancesTab';
import { MeterLayout } from '@/features/electricity/MeterLayout';
import { MeterSettingsTab } from '@/features/electricity/MeterSettingsTab';
import { MetersTab } from '@/features/electricity/MetersTab';
import { ReadingsTab } from '@/features/electricity/ReadingsTab';
import { RechargesTab } from '@/features/electricity/RechargesTab';
import { InvitationsTab } from '@/features/properties/InvitationsTab';
import { MembersTab } from '@/features/properties/MembersTab';
import { PropertiesPage } from '@/features/properties/PropertiesPage';
import { PropertyLayout } from '@/features/properties/PropertyLayout';
import { SettingsTab } from '@/features/properties/SettingsTab';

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
                            { path: 'settings', element: <MeterSettingsTab /> },
                          ],
                        },
                      ],
                    },
                    { path: 'settings', element: <SettingsTab /> },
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
