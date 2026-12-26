import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { PreferencesProvider } from './contexts/PreferencesContext.tsx';
import { AuthProvider } from './contexts/AuthContext.tsx';
import { AppLayout } from './components/layout/AppLayout.tsx';
import { APP_MODULES } from './lib/modules.ts';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { SourceRegistryPage } from './pages/SourceRegistryPage.tsx';
import { SchedulePage } from './pages/SchedulePage.tsx';
import { SettingsAndBackupPage } from './pages/SettingsAndBackupPage.tsx';
import { ModuleBlueprintPage } from './pages/ModuleBlueprintPage.tsx';

export default function App() {
  const blueprintModules = APP_MODULES.filter((m) => m.status === 'blueprint');

  return (
    <PreferencesProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppLayout>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/sources" element={<SourceRegistryPage />} />
              <Route path="/schedule" element={<SchedulePage />} />
              <Route path="/settings" element={<SettingsAndBackupPage />} />
              {blueprintModules.map((mod) => (
                <Route
                  key={mod.id}
                  path={mod.path}
                  element={<ModuleBlueprintPage module={mod} />}
                />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppLayout>
          <Toaster position="bottom-right" richColors />
        </BrowserRouter>
      </AuthProvider>
    </PreferencesProvider>
  );
}
