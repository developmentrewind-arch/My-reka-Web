import {
  Activity,
  BarChart3,
  Bell,
  Globe,
  Info,
  KeyRound,
  LocateFixed,
  LogOut,
  Network,
  QrCode,
  RefreshCw,
  Save,
  ShieldCheck,
  Signal,
  Sparkles,
  Trash2,
  Wifi,
} from 'lucide-react';

import { Card, Chips, ListCard, NavRow, Screen, SectionLabel } from '@mifi/components/ui';
import { useAuth } from '@mifi/context/auth';
import { confirm, useAction } from '@mifi/hooks/useAction';
import { api } from '@mifi/lib/api';
import { APP_VERSION } from '@mifi/lib/app-info';
import { type ThemePreference, useThemePreference } from '@mifi/theme';

const THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function SettingsView({ onNavigate }: { onNavigate: (route: string) => void }) {
  const auth = useAuth();
  const { busy, run } = useAction();
  const [themePref, setThemePref] = useThemePreference();

  function restart() {
    confirm({
      title: 'Restart the router?',
      message: 'Every device will lose its connection for about a minute.',
      confirmLabel: 'Restart',
      onConfirm: () =>
        run(api.reboot, 'The router is restarting. It will be back in about a minute.'),
    });
  }

  function factoryReset() {
    confirm({
      title: 'Erase all router settings?',
      message:
        'The Wi-Fi name and password, APN, and admin password all return to the factory defaults printed on the router. Every device will be disconnected and must rejoin with the default Wi-Fi password.',
      confirmLabel: 'Erase and reset',
      destructive: true,
      onConfirm: () =>
        run(
          api.factoryReset,
          'Factory reset started. Rejoin the default Wi-Fi when it returns.'
        ),
    });
  }

  return (
    <Screen
      title="Settings"
      subtitle={`${auth.username} · ${auth.host}`}
    >
      <SectionLabel>M6 Studio &amp; Diagnostics</SectionLabel>
      <ListCard>
        <NavRow
          icon={<Sparkles className="h-4.5 w-4.5" />}
          title="M6 Auto-APN & Modem Studio"
          detail="6-stage RF diagnostic, PLMN auto-APN & JSON console"
          badge="M6"
          onPress={() => onNavigate('/studio')}
          last
        />
      </ListCard>

      <SectionLabel>Hotspot</SectionLabel>
      <ListCard>
        <NavRow
          icon={<Wifi className="h-4.5 w-4.5" />}
          title="Wi-Fi hotspot"
          detail="Name, password, channel, on/off"
          onPress={() => onNavigate('/settings/wifi')}
        />
        <NavRow
          icon={<QrCode className="h-4.5 w-4.5" />}
          title="Share Wi-Fi"
          detail="QR code for guests to scan"
          onPress={() => onNavigate('/settings/wifi-share')}
          last
        />
      </ListCard>

      <SectionLabel>Monitoring</SectionLabel>
      <ListCard>
        <NavRow
          icon={<Bell className="h-4.5 w-4.5" />}
          title="Alerts"
          detail="Low battery, lost connection, new devices"
          onPress={() => onNavigate('/settings/alerts')}
        />
        <NavRow
          icon={<BarChart3 className="h-4.5 w-4.5" />}
          title="History"
          detail="Signal, battery and temperature over time"
          onPress={() => onNavigate('/history')}
        />
        <NavRow
          icon={<LocateFixed className="h-4.5 w-4.5" />}
          title="Signal finder"
          detail="Find the best spot for the router"
          onPress={() => onNavigate('/signal')}
          last
        />
      </ListCard>

      <SectionLabel>Mobile data</SectionLabel>
      <ListCard>
        <NavRow
          icon={<Signal className="h-4.5 w-4.5" />}
          title="Mobile network"
          detail="Network mode, SIM card, USB tethering"
          onPress={() => onNavigate('/settings/mobile')}
        />
        <NavRow
          icon={<Globe className="h-4.5 w-4.5" />}
          title="APN"
          detail="Access point & Auto-APN matching"
          onPress={() => onNavigate('/settings/apn')}
        />
        <NavRow
          icon={<Activity className="h-4.5 w-4.5" />}
          title="Connection check"
          detail="Addresses used to detect a dropped link"
          onPress={() => onNavigate('/settings/connection')}
          last
        />
      </ListCard>

      <SectionLabel>Local network</SectionLabel>
      <ListCard>
        <NavRow
          icon={<Network className="h-4.5 w-4.5" />}
          title="LAN & DHCP"
          detail="Router address and IP range"
          onPress={() => onNavigate('/settings/lan')}
          last
        />
      </ListCard>

      <SectionLabel>System</SectionLabel>
      <ListCard>
        <NavRow
          icon={<ShieldCheck className="h-4.5 w-4.5" />}
          title="Security check"
          detail="Default and weak passwords"
          onPress={() => onNavigate('/security')}
        />
        <NavRow
          icon={<Save className="h-4.5 w-4.5" />}
          title="Backup & restore"
          detail="Save settings and put them back after a reset"
          onPress={() => onNavigate('/settings/backup')}
        />
        <NavRow
          icon={<Info className="h-4.5 w-4.5" />}
          title="Device info"
          detail="Firmware, IMEI, SIM identifiers"
          onPress={() => onNavigate('/settings/device-info')}
        />
        <NavRow
          icon={<KeyRound className="h-4.5 w-4.5" />}
          title="Admin password"
          detail="Change the router sign-in password"
          onPress={() => onNavigate('/settings/password')}
        />
        <NavRow
          icon={<RefreshCw className="h-4.5 w-4.5" />}
          title="Restart router"
          onPress={busy ? () => {} : restart}
          chevron={false}
        />
        <NavRow
          icon={<Trash2 className="h-4.5 w-4.5" />}
          title="Factory reset"
          tone="danger"
          onPress={busy ? () => {} : factoryReset}
          chevron={false}
          last
        />
      </ListCard>

      <SectionLabel>Appearance</SectionLabel>
      <Card>
        <Chips
          label="Theme"
          options={THEME_OPTIONS}
          value={themePref}
          onChange={setThemePref}
        />
      </Card>

      <SectionLabel>Account</SectionLabel>
      <ListCard>
        <NavRow
          icon={<LogOut className="h-4.5 w-4.5" />}
          title="Sign out"
          detail="Forgets the saved password in this browser"
          onPress={() => void auth.signOut()}
          chevron={false}
          last
        />
      </ListCard>

      <SectionLabel>About</SectionLabel>
      <ListCard>
        <NavRow
          icon={<Sparkles className="h-4.5 w-4.5" />}
          title="About MiFi Manager"
          detail={`Version ${APP_VERSION} · M6 Studio Edition`}
          onPress={() => onNavigate('/settings/about')}
          last
        />
      </ListCard>
    </Screen>
  );
}
