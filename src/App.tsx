import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '@/lib/query-client';
import { supabaseEnv } from '@/lib/env';
import { SessionProvider } from '@/hooks/use-session';
import { HouseholdProvider } from '@/hooks/use-household';
import { ToastProvider } from '@/hooks/use-toast';
import { ExpenseComposerProvider } from '@/features/expenses/use-expense-composer';
import { ErrorBoundary } from '@/components/system/ErrorBoundary';
import { ConfigurationNotice } from '@/components/system/system-screens';
import { MaintenanceScreen } from '@/components/system/MaintenanceScreen';
import { adminSettings } from '@/config/admin-settings';
import { RequireHousehold, RequireSession } from '@/components/auth/route-guards';
import { AppShell } from '@/components/layout/AppShell';
import { Toaster } from '@/components/ui/toaster';

import { LandingPage } from '@/routes/LandingPage';
import { AuthPage } from '@/routes/AuthPage';
import { OnboardingPage } from '@/routes/OnboardingPage';
import { DashboardPage } from '@/routes/DashboardPage';
import { TransactionsPage } from '@/routes/TransactionsPage';
import { AnalyticsPage } from '@/routes/AnalyticsPage';
import { BudgetsPage } from '@/routes/BudgetsPage';
import { MembersPage } from '@/routes/MembersPage';
import { SettingsPage } from '@/routes/SettingsPage';
import { AiAssistantPage } from '@/routes/AiAssistantPage';

/**
 * Landing route. Everything simply enters the app; an active session (or the
 * sign-in screen) takes over from there.
 */
function RootRedirect() {
  return <Navigate to="/app" replace />;
}

export function App() {
  const [queryClient] = useState(() => createQueryClient());

  if (adminSettings.maintenanceMode) {
    return <MaintenanceScreen />;
  }

  if (!supabaseEnv.isConfigured) {
    return <ConfigurationNotice />;
  }

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <SessionProvider>
            <HouseholdProvider>
              <BrowserRouter>
                <Routes>
                  {/* Public authentication */}
                  <Route path="/auth" element={<AuthPage />} />

                  {/* Onboarding: Authenticated but may need to create/join household */}
                  <Route
                    path="/onboarding"
                    element={
                      <RequireSession>
                        <OnboardingPage />
                      </RequireSession>
                    }
                  />

                  {/* App shell routes: Session + Household required */}
                  <Route
                    path="/app"
                    element={
                      <RequireSession>
                        <RequireHousehold>
                          <ExpenseComposerProvider>
                            <AppShell />
                          </ExpenseComposerProvider>
                        </RequireHousehold>
                      </RequireSession>
                    }
                  >
                    <Route index element={<DashboardPage />} />
                    <Route path="transactions" element={<TransactionsPage />} />
                    <Route path="analytics" element={<AnalyticsPage />} />
                    <Route path="budgets" element={<BudgetsPage />} />
                    <Route path="members" element={<MembersPage />} />
                    <Route path="assistant" element={<AiAssistantPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                  </Route>

                  {/* Public landing page & fallback */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="*" element={<RootRedirect />} />
                </Routes>
                <Toaster />
              </BrowserRouter>
            </HouseholdProvider>
          </SessionProvider>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
