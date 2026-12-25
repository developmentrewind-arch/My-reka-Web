import { Activity, ArrowLeft, Home, Settings, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ToastProvider } from '@mifi/components/toast';
import { AuthProvider, useAuth } from '@mifi/context/auth';
import { useColors } from '@mifi/theme';
import { DeviceDetailView } from '@mifi/views/DeviceDetailView';
import { DevicesView } from '@mifi/views/DevicesView';
import { HistoryView } from '@mifi/views/HistoryView';
import { HomeView } from '@mifi/views/HomeView';
import { LoginView } from '@mifi/views/LoginView';
import { ModemStudioView } from '@mifi/views/ModemStudioView';
import { SecurityView } from '@mifi/views/SecurityView';
import {
  ApnView,
  ConnectionView,
  LanView,
  MobileView,
  WifiShareView,
  WifiView,
} from '@mifi/views/SettingsNetworkViews';
import {
  AboutView,
  AlertsView,
  BackupView,
  DeviceInfoView,
  PasswordView,
} from '@mifi/views/SettingsSystemViews';
import { SettingsView } from '@mifi/views/SettingsView';
import { SignalFinderView } from '@mifi/views/SignalFinderView';

export type MifiTabRoute = '/' | '/devices' | '/studio' | '/settings';

function isTabRoute(route: string): route is MifiTabRoute {
  return route === '/' || route === '/devices' || route === '/studio' || route === '/settings';
}

interface MifiShellProps {
  onClose: () => void;
  initialHost?: string;
  initialRoute?: string;
}

function MifiShell({ onClose, initialHost, initialRoute }: MifiShellProps) {
  const c = useColors();
  const { status, host } = useAuth();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [history, setHistory] = useState<string[]>(() =>
    initialRoute && initialRoute !== '/' ? ['/', initialRoute] : ['/']
  );
  const [deviceParams, setDeviceParams] = useState<{ mac: string; online: boolean } | null>(null);
  const route = history[history.length - 1] ?? '/';

  useEffect(() => {
    if (initialRoute) {
      setHistory(initialRoute !== '/' ? ['/', initialRoute] : ['/']);
    }
  }, [initialRoute]);

  function scrollTop() {
    scrollRef.current?.scrollTo({ top: 0 });
  }

  function navigate(next: string) {
    scrollTop();
    if (isTabRoute(next)) {
      setHistory([next]);
    } else {
      setHistory((prev) => [...prev, next]);
    }
  }

  function goBack() {
    scrollTop();
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : ['/']));
  }

  if (status === 'loading') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center"
        style={{ backgroundColor: c.bg, color: c.text }}
      >
        <div className="text-sm font-medium" style={{ color: c.sub }}>
          Memuat MiFi Manager…
        </div>
      </div>
    );
  }

  if (status === 'signedOut') {
    return (
      <div
        className="fixed inset-0 z-50 overflow-y-auto"
        style={{ backgroundColor: c.bg, color: c.text }}
      >
        <LoginView initialHost={initialHost} onBack={onClose} />
      </div>
    );
  }

  const activeTab: MifiTabRoute = isTabRoute(route)
    ? route
    : route.startsWith('/device/')
      ? '/devices'
      : route === '/studio'
        ? '/studio'
        : route.startsWith('/settings') || route === '/security'
          ? '/settings'
          : '/';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden"
      style={{ backgroundColor: c.bg, color: c.text }}
    >
      {/* Top Bar */}
      <header
        className="shrink-0 border-b backdrop-blur-md"
        style={{ backgroundColor: `${c.card}E6`, borderColor: c.border }}
      >
        <div className="mx-auto flex h-13 max-w-2xl items-center justify-between px-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Kembali ke browser"
              className="flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-opacity hover:opacity-80"
              style={{ backgroundColor: c.input, color: c.text }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Browser</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex cursor-pointer items-center gap-2"
            >
              <div
                className="flex h-7 w-7 items-center justify-center rounded-lg"
                style={{ backgroundColor: c.accent }}
              >
                <div className="flex h-3.5 items-end gap-[2px]">
                  {[0.4, 0.65, 0.85, 1].map((h) => (
                    <div
                      key={h}
                      style={{
                        width: 2.5,
                        height: 14 * h,
                        borderRadius: 1,
                        backgroundColor: c.onAccent,
                      }}
                    />
                  ))}
                </div>
              </div>
              <span className="text-sm font-bold tracking-tight" style={{ color: c.text }}>
                MiFi Manager
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => navigate('/studio')}
            className="flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-opacity hover:opacity-85"
            style={{ backgroundColor: c.accentSoft, color: c.accent }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: c.success }}
            />
            <span className="tabular-nums">{host}</span>
          </button>
        </div>
      </header>

      {/* Scrollable Main Content */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto pb-20">
        {route === '/' && <HomeView onNavigate={navigate} />}
        {route === '/devices' && (
          <DevicesView
            onSelectDevice={(mac, online) => {
              setDeviceParams({ mac, online });
              navigate(`/device/${mac}`);
            }}
          />
        )}
        {route === '/studio' && <ModemStudioView onNavigate={navigate} />}
        {route === '/settings' && <SettingsView onNavigate={navigate} />}
        {route.startsWith('/device/') && deviceParams && (
          <DeviceDetailView
            mac={deviceParams.mac}
            online={deviceParams.online}
            onBack={goBack}
          />
        )}
        {route === '/history' && <HistoryView onBack={goBack} />}
        {route === '/signal' && <SignalFinderView onBack={goBack} />}
        {route === '/security' && <SecurityView onBack={goBack} onNavigate={navigate} />}
        {route === '/settings/wifi' && <WifiView onBack={goBack} onNavigate={navigate} />}
        {route === '/settings/wifi-share' && <WifiShareView onBack={goBack} />}
        {route === '/settings/mobile' && <MobileView onBack={goBack} />}
        {route === '/settings/apn' && <ApnView onBack={goBack} onNavigate={navigate} />}
        {route === '/settings/connection' && <ConnectionView onBack={goBack} />}
        {route === '/settings/lan' && <LanView onBack={goBack} />}
        {route === '/settings/device-info' && <DeviceInfoView onBack={goBack} />}
        {route === '/settings/password' && <PasswordView onBack={goBack} />}
        {route === '/settings/alerts' && <AlertsView onBack={goBack} />}
        {route === '/settings/backup' && <BackupView onBack={goBack} />}
        {route === '/settings/about' && <AboutView onBack={goBack} />}
      </div>

      {/* Bottom Tab Bar */}
      <nav
        className="shrink-0 border-t backdrop-blur-md"
        style={{ backgroundColor: `${c.card}F2`, borderColor: c.border }}
      >
        <div className="mx-auto grid h-16 max-w-2xl grid-cols-4">
          {(
            [
              { route: '/', label: 'Home', icon: Home },
              { route: '/devices', label: 'Devices', icon: Smartphone },
              { route: '/studio', label: 'M6 Studio', icon: Activity },
              { route: '/settings', label: 'Settings', icon: Settings },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.route;
            return (
              <button
                key={tab.route}
                type="button"
                onClick={() => navigate(tab.route)}
                className="flex cursor-pointer flex-col items-center justify-center gap-1 transition-colors"
                style={{ color: active ? c.accent : c.faint }}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-semibold">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export interface MifiAppProps {
  open: boolean;
  onClose: () => void;
  initialHost?: string;
  initialRoute?: string;
}

export function MifiApp({ open, onClose, initialHost, initialRoute }: MifiAppProps) {
  if (!open) return null;
  return (
    <AuthProvider>
      <ToastProvider>
        <MifiShell
          onClose={onClose}
          initialHost={initialHost}
          initialRoute={initialRoute}
        />
      </ToastProvider>
    </AuthProvider>
  );
}

export default MifiApp;
