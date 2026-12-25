import {
  Activity,
  ArrowLeftRight,
  BatteryCharging,
  BarChart3,
  LocateFixed,
  QrCode,
  RefreshCw,
  Save,
  Smartphone,
  Thermometer,
  Clock,
} from 'lucide-react';
import type { ReactNode } from 'react';

import {
  Card,
  LoadGate,
  Notice,
  Pill,
  Row,
  Screen,
  SectionLabel,
  SignalBars,
  Stat,
} from '@mifi/components/ui';
import { confirm, useAction } from '@mifi/hooks/useAction';
import { useRouterData } from '@mifi/hooks/useRouterData';
import { api } from '@mifi/lib/api';
import { analyzeApnHealth } from '@mifi/lib/auto-apn';
import { passwordIsOneOf } from '@mifi/lib/client';
import { loadRegistry, normalizeMac } from '@mifi/lib/devices';
import { formatUptime, signalQuality, toNumber } from '@mifi/lib/format';
import { batteryTrend, formatHoursLeft, loadHistory } from '@mifi/lib/history';
import { processReading } from '@mifi/lib/monitor';
import { DEFAULT_ADMIN_PASSWORDS, securityIssues } from '@mifi/lib/security';
import { useColors } from '@mifi/theme';

const SIM_SWITCH_MS = 1800;

async function loadDashboard() {
  const status = await api.allStatus();
  const sys = await api.sysInfo();
  const overview = await api.overview();
  const connected = await api.devices().catch(() => null);

  await processReading(status, sys, connected, 2);

  const registry = await loadRegistry();
  const unrecognised = (connected ?? []).filter(
    (d) => registry[normalizeMac(d.devmac)]?.trusted === false
  ).length;
  const trend = batteryTrend(await loadHistory(), Date.now());
  return { status, sys, overview, unrecognised, trend };
}

async function loadExtras() {
  const wifi = await api.wifi();
  const config = await api.config();
  const apns = await api.apns();
  const sim = config.simnum > 1 ? await api.sim() : null;
  return { wifi, config, apns, sim };
}

function ActionTile({
  icon,
  label,
  onPress,
  disabled,
  badge,
}: {
  icon: ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  badge?: string;
}) {
  const c = useColors();
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={disabled}
      className="relative flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[14px] border px-2 py-3 transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
      style={{ backgroundColor: c.card, borderColor: c.border }}
    >
      {badge ? (
        <span
          className="absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase"
          style={{ backgroundColor: c.accentSoft, color: c.accent }}
        >
          {badge}
        </span>
      ) : null}
      <span style={{ color: c.accent }}>{icon}</span>
      <span className="truncate text-xs font-medium" style={{ color: c.text }}>
        {label}
      </span>
    </button>
  );
}

export function HomeView({ onNavigate }: { onNavigate: (route: string) => void }) {
  const c = useColors();
  const { data, error, loading, refreshing, refresh } = useRouterData(loadDashboard, {
    intervalMs: 10000,
  });
  const extras = useRouterData(loadExtras);
  const { busy, run } = useAction();

  const status = data?.status;
  const sys = data?.sys;
  const overview = data?.overview;

  const quality = signalQuality(status?.signalStrength);
  const simOk = status ? status.simCardState !== 'invalid' : true;
  const online = status?.internetState === 'connected';
  const battery = toNumber(sys?.batcap);
  const temperature = toNumber(sys?.cputemp);
  const deviceCount = (toNumber(sys?.wifinum) ?? 0) + (toNumber(sys?.ethnum) ?? 0);

  const connection = !simOk
    ? ({ label: 'No SIM card', tone: 'danger' } as const)
    : online
      ? ({ label: 'Connected', tone: 'success' } as const)
      : ({ label: 'No internet', tone: 'warn' } as const);

  const trend = data?.trend ?? null;
  const batteryDetail =
    trend?.state === 'draining'
      ? `About ${formatHoursLeft(trend.hoursLeft)} left`
      : trend?.state === 'charging'
        ? 'Charging'
        : undefined;

  const issues = extras.data
    ? securityIssues({
        adminPasswordIsDefault: passwordIsOneOf(DEFAULT_ADMIN_PASSWORDS),
        wifi: extras.data.wifi,
      })
    : [];
  const apnAudit =
    extras.data && status
      ? analyzeApnHealth(overview?.IMSI || status.imsi, status.carrier, extras.data.apns)
      : null;

  const unrecognised = data?.unrecognised ?? 0;

  const sim = extras.data?.sim ?? null;
  const otherSlot = sim && extras.data?.config.simnum === 2 ? (sim.simset === 0 ? 1 : 0) : null;
  const simNeedsPassword = extras.data?.config.simhaspwd === true;

  function restart() {
    confirm({
      title: 'Restart the router?',
      message: 'Every device will lose its connection for about a minute.',
      confirmLabel: 'Restart',
      onConfirm: () =>
        run(api.reboot, 'The router is restarting. It will be back in about a minute.'),
    });
  }

  function switchSim() {
    if (otherSlot === null || !sim) return;
    if (simNeedsPassword) {
      onNavigate('/settings/mobile');
      return;
    }
    confirm({
      title: `Switch to SIM ${otherSlot + 1}?`,
      message: 'Mobile data will be unavailable briefly while the router switches.',
      confirmLabel: 'Switch',
      onConfirm: async () => {
        const ok = await run(async () => {
          await api.setSim(otherSlot, sim.spassw ?? '');
          await new Promise((resolve) => setTimeout(resolve, SIM_SWITCH_MS));
        }, `Now using SIM ${otherSlot + 1}`);
        if (ok) {
          await extras.reload();
          refresh();
        }
      },
    });
  }

  return (
    <Screen
      title={status?.carrier || 'Home'}
      subtitle={overview?.SSID}
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        void extras.reload();
      }}
    >
      <LoadGate loading={loading} error={error} hasData={data !== null} onRetry={refresh}>
        {apnAudit && apnAudit.status !== 'optimal' ? (
          <Notice
            tone={apnAudit.status === 'mismatch' ? 'danger' : 'warn'}
            action={{
              label: 'Open M6 Auto-APN Studio',
              onPress: () => onNavigate('/studio'),
            }}
          >
            {apnAudit.summary}
          </Notice>
        ) : null}

        {issues.length > 0 ? (
          <Notice
            tone={issues.some((i) => i.severity === 'high') ? 'danger' : 'warn'}
            action={{ label: 'Review and fix', onPress: () => onNavigate('/security') }}
          >
            {issues.length === 1
              ? `Security: ${issues[0].title.toLowerCase()}.`
              : `${issues.length} security issues leave this hotspot easy to get into.`}
          </Notice>
        ) : null}

        {unrecognised > 0 ? (
          <Notice
            tone="warn"
            action={{ label: 'See devices', onPress: () => onNavigate('/devices') }}
          >
            {unrecognised === 1
              ? 'A new device is connected to your hotspot.'
              : `${unrecognised} new devices are connected to your hotspot.`}
          </Notice>
        ) : null}

        <Card>
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <Pill label={connection.label} tone={connection.tone} />
              <div>
                <div
                  className="text-[28px] font-bold leading-tight tracking-tight"
                  style={{ color: c.text }}
                >
                  {quality.label}
                </div>
                <div className="text-[15px]" style={{ color: c.sub }}>
                  {quality.known ? `Signal ${status?.signalStrength} dBm` : 'No signal reading'}
                </div>
              </div>
            </div>
            <SignalBars level={quality.level} known={quality.known} size={64} />
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Stat
            icon={<BatteryCharging className="h-5 w-5" />}
            label="Battery"
            value={battery !== null ? `${battery}%` : '—'}
            detail={batteryDetail}
            tone={
              battery !== null && battery <= 15
                ? 'danger'
                : battery !== null && battery <= 30
                  ? 'warn'
                  : 'default'
            }
          />
          <Stat
            icon={<Smartphone className="h-5 w-5" />}
            label="Devices"
            value={String(deviceCount)}
          />
          <Stat
            icon={<Thermometer className="h-5 w-5" />}
            label="Temperature"
            value={temperature !== null ? `${temperature}°C` : '—'}
          />
          <Stat
            icon={<Clock className="h-5 w-5" />}
            label="Uptime"
            value={formatUptime(sys?.sysruntime)}
          />
        </div>

        <SectionLabel>Quick actions</SectionLabel>
        <div className="grid grid-cols-3 gap-2">
          <ActionTile
            icon={<Activity className="h-5.5 w-5.5" />}
            label="M6 Studio"
            badge="M6"
            onPress={() => onNavigate('/studio')}
          />
          <ActionTile
            icon={<QrCode className="h-5.5 w-5.5" />}
            label="Share Wi-Fi"
            onPress={() => onNavigate('/settings/wifi-share')}
          />
          <ActionTile
            icon={<LocateFixed className="h-5.5 w-5.5" />}
            label="Signal finder"
            onPress={() => onNavigate('/signal')}
          />
          <ActionTile
            icon={<BarChart3 className="h-5.5 w-5.5" />}
            label="History"
            onPress={() => onNavigate('/history')}
          />
          {otherSlot !== null ? (
            <ActionTile
              icon={<ArrowLeftRight className="h-5.5 w-5.5" />}
              label={`Use SIM ${otherSlot + 1}`}
              onPress={switchSim}
              disabled={busy}
            />
          ) : null}
          <ActionTile
            icon={<Save className="h-5.5 w-5.5" />}
            label="Backup"
            onPress={() => onNavigate('/settings/backup')}
          />
          <ActionTile
            icon={<RefreshCw className="h-5.5 w-5.5" />}
            label="Restart"
            onPress={restart}
            disabled={busy}
          />
        </div>

        <Card className="py-1">
          <Row label="Wi-Fi hotspot" value={status?.wifiapstatus === 'on' ? 'On' : 'Off'} />
          <Row label="Network name" value={overview?.SSID} />
          <Row label="SIM card" value={simOk ? 'Ready' : 'Not detected'} />
          <Row label="WAN IP" value={overview?.WANIP} mono />
          <Row label="Router time" value={sys?.systime} last />
        </Card>
      </LoadGate>
    </Screen>
  );
}
