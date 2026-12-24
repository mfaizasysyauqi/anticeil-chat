import { BrowserRouter } from 'react-router-dom';
import { appBase } from '@/shared/utils/app-base';
import { QueryProvider } from '@/core/providers/query-provider';
import { SocketProvider } from '@/core/providers/socket-provider';
import { ThemeProvider } from '@/core/theme';
import { I18nProvider } from '@/core/i18n';
import { AppRoutes } from '@/core/app/app-routes';
import { EventBridge } from '@/core/app/event-bridge';
import { StudioDesktopAgent } from '@/features/studio/presentation/hooks/use-studio-desktop-agent';
import { AppearancePreviewPanel } from '@/core/app/appearance-preview';
import { FamilyScreenTimeGuard } from '@/features/user-settings/presentation/components/tabs/family-center/family-screen-time-guard';
import { FloatingAntAppLayer } from '@/features/ant-apps/presentation/components/floating-antapp-layer';
import { AntAppSurfaceHost } from '@/features/ant-apps/presentation/runtime/antapp-surface';

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <QueryProvider>
          <SocketProvider>
            <EventBridge />
            <StudioDesktopAgent />
            <BrowserRouter
              basename={appBase || '/'}
              future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
            >
              <div className="app-shell w-full h-full h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-row font-sans antialiased bg-background text-foreground">
                <div className="flex-1 min-w-0 h-full overflow-hidden flex flex-col">
                  <AppRoutes />
                </div>
                <AppearancePreviewPanel />
                <FamilyScreenTimeGuard />
                <AntAppSurfaceHost />
                <FloatingAntAppLayer />
              </div>
            </BrowserRouter>
          </SocketProvider>
        </QueryProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
