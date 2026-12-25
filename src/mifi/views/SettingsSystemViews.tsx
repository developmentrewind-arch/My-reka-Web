import {
  Activity,
  Bell,
  Download,
  ExternalLink,
  Lock,
  Save,
  Share2,
  Signal,
  Sparkles,
  Trash2,
  User,
  Wifi,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { useToast } from '@mifi/components/toast';
import {
  Button,
  Card,
  Chips,
  Divider,
  Field,
  ListCard,
  LoadGate,
  NavRow,
  Notice,
  Row,
  Screen,
  SectionLabel,
  ToggleRow,
} from '@mifi/components/ui';
import { useAuth } from '@mifi/context/auth';
import { confirm } from '@mifi/hooks/useAction';
import { useRouterData } from '@mifi/hooks/useRouterData';
import {
  type AlertSettings,
  DEFAULT_ALERT_SETTINGS,
  loadAlertSettings,
  saveAlertSettings,
} from '@mifi/lib/alerts';
import { api } from '@mifi/lib/api';
import {
  APP_NAME,
  APP_VERSION,
  DEVELOPER_NAME,
  DEVELOPER_URL,
  RELEASES_URL,
  REPO_URL,
  STUDIO_NAME,
} from '@mifi/lib/app-info';
import {
  type Backup,
  captureBackup,
  deleteBackup,
  diffBackup,
  exportText,
  listBackups,
  parseBackupText,
  readCurrent,
  restoreBackup,
  type RestoreResult,
  saveBackup,
  SECTION_LABELS,
} from '@mifi/lib/backup';
import { currentHost, replacePassword, RouterError } from '@mifi/lib/client';
import { errorMessage, formatDateTime, formatUptime, toNumber } from '@mifi/lib/format';
import {
  notificationPermission,
  type PermissionState,
  present,
  requestNotificationPermission,
} from '@mifi/lib/notify';
import { useColors } from '@mifi/theme';

/* ---------- Device Info ---------- */

async function loadDeviceInfo() {
  const overview = await api.overview();
  const sys = await api.sysInfo();
  const produce = await api.produceInfo().catch(() => null);
  return { overview, sys, produce };
}

export function DeviceInfoView({ onBack }: { onBack: () => void }) {
  const c = useColors();
  const toast = useToast();
  const { data, error, loading, refreshing, refresh } = useRouterData(loadDeviceInfo);
  const o = data?.overview;
  const sys = data?.sys;
  const produce = data?.produce;
  const temperature = toNumber(sys?.cputemp);

  const copy = (label: string, value: string | undefined) =>
    value
      ? () => {
          void navigator.clipboard.writeText(value);
          toast.success(`${label} copied`);
        }
      : undefined;

  return (
    <Screen title="Device info" onBack={onBack} refreshing={refreshing} onRefresh={refresh}>
      <LoadGate loading={loading} error={error} hasData={data !== null} onRetry={refresh}>
        <SectionLabel>Router</SectionLabel>
        <Card className="py-1">
          <Row label="Firmware" value={o?.SYSVER} onCopy={copy('Firmware version', o?.SYSVER)} mono />
          <Row label="Hardware" value={o?.HWVER} />
          <Row label="Web interface" value={o?.WEBVER} />
          <Row label="Serial number" value={o?.SN1} onCopy={copy('Serial number', o?.SN1)} mono last />
        </Card>

        <SectionLabel>Mobile</SectionLabel>
        <Card className="py-1">
          <Row label="IMEI" value={o?.IMEI} onCopy={copy('IMEI', o?.IMEI)} mono />
          <Row label="IMSI" value={o?.IMSI} onCopy={copy('IMSI', o?.IMSI)} mono />
          <Row label="ICCID" value={o?.ICCID} onCopy={copy('ICCID', o?.ICCID)} mono />
          <Row label="WAN IP" value={o?.WANIP} onCopy={copy('WAN IP', o?.WANIP)} mono />
          <Row label="Cell ID" value={sys?.cellid} mono />
          <Row label="Base station ID" value={sys?.bsid} mono last />
        </Card>

        <SectionLabel>Status</SectionLabel>
        <Card className="py-1">
          <Row label="Router time" value={sys?.systime} />
          <Row label="Uptime" value={formatUptime(sys?.sysruntime)} />
          <Row
            label="CPU temperature"
            value={temperature !== null ? `${temperature}°C` : null}
            last
          />
        </Card>

        {produce ? (
          <>
            <SectionLabel>Factory checks</SectionLabel>
            <Card className="py-1">
              <Row
                label="Radio calibration"
                value={produce.calstatus === '1' ? 'Calibrated' : 'Not calibrated'}
              />
              <Row
                label="Wi-Fi test"
                value={produce.wificheckstatus === '1' ? 'Passed' : 'Not tested'}
                last
              />
            </Card>
          </>
        ) : null}

        <p className="text-center text-[13px]" style={{ color: c.faint }}>
          Click a highlighted identifier to copy it
        </p>
      </LoadGate>
    </Screen>
  );
}

/* ---------- Admin Password ---------- */

export function PasswordView({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mismatch = again.length > 0 && again !== next ? 'The passwords do not match.' : null;
  const canSubmit = current.length > 0 && next.length > 0 && next === again;

  async function submit() {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.changePassword(current, next);
      await replacePassword(next);
      toast.success('Admin password changed');
      onBack();
    } catch (err) {
      setError(
        err instanceof RouterError && err.kind === 'rejected'
          ? 'The router refused the change. Check that the current password is right.'
          : errorMessage(err)
      );
      setBusy(false);
    }
  }

  return (
    <Screen title="Admin password" onBack={onBack}>
      <Notice>
        This is the password for signing in to the router&apos;s settings, not the Wi-Fi password.
      </Notice>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Card className="flex flex-col gap-4">
        <Field
          label="Current password"
          value={current}
          onChangeText={setCurrent}
          secret
          disabled={busy}
        />
        <Field
          label="New password"
          value={next}
          onChangeText={setNext}
          secret
          disabled={busy}
          hint="Pick something other than the default printed on the router."
        />
        <Field
          label="Confirm new password"
          value={again}
          onChangeText={setAgain}
          secret
          disabled={busy}
          error={mismatch}
        />
      </Card>
      <Button title="Change password" onPress={submit} loading={busy} disabled={!canSubmit} />
    </Screen>
  );
}

/* ---------- Alerts ---------- */

const BATTERY_LEVELS = [10, 15, 20, 30].map((n) => ({ value: String(n), label: `${n}%` }));
const TEMPERATURES = [75, 80, 85, 90].map((n) => ({ value: String(n), label: `${n}°C` }));

export function AlertsView({ onBack }: { onBack: () => void }) {
  const c = useColors();
  const toast = useToast();
  const [settings, setSettings] = useState<AlertSettings>(DEFAULT_ALERT_SETTINGS);
  const [ready, setReady] = useState(false);
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await loadAlertSettings();
      const state = stored.enabled ? await notificationPermission() : 'undetermined';
      if (cancelled) return;
      setSettings(stored);
      setPermission(state);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const update = useCallback(async (changes: Partial<AlertSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...changes };
      void saveAlertSettings(next);
      return next;
    });
  }, []);

  async function toggleEnabled(on: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      if (on) {
        await requestNotificationPermission();
        setPermission(await notificationPermission());
      }
      await update({ enabled: on });
      toast.success(on ? 'Alerts enabled' : 'Alerts paused');
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    await present([
      {
        key: 'test',
        title: 'Test alert',
        body: 'Alerts from MiFi Manager are working.',
      },
    ]);
  }

  const off = !settings.enabled;

  return (
    <Screen title="Alerts" onBack={onBack}>
      <Card>
        <ToggleRow
          title="Alerts"
          detail="Show an alert when something on the hotspot needs attention while this tab is open."
          value={settings.enabled}
          onValueChange={toggleEnabled}
          disabled={!ready || busy}
        />
      </Card>

      {permission === 'denied' ? (
        <Notice tone="warn">
          Browser desktop notifications are blocked; alerts will still appear as in-app banners.
        </Notice>
      ) : null}

      <SectionLabel>Alert me about</SectionLabel>
      <Card className={`flex flex-col gap-4 ${off ? 'opacity-50' : ''}`}>
        <ToggleRow
          title="Low battery"
          value={settings.lowBattery}
          onValueChange={(lowBattery) => update({ lowBattery })}
          disabled={off}
        />
        {settings.lowBattery ? (
          <Chips
            label="When the battery drops to"
            options={BATTERY_LEVELS}
            value={String(settings.batteryThreshold)}
            onChange={(v) => update({ batteryThreshold: Number(v) })}
            disabled={off}
          />
        ) : null}
        <Divider />
        <ToggleRow
          title="Internet lost or restored"
          value={settings.internetDown}
          onValueChange={(internetDown) => update({ internetDown })}
          disabled={off}
        />
        <Divider />
        <ToggleRow
          title="New device joins"
          detail="A device that has never connected to this hotspot before."
          value={settings.newDevice}
          onValueChange={(newDevice) => update({ newDevice })}
          disabled={off}
        />
        <Divider />
        <ToggleRow
          title="Overheating"
          value={settings.overheat}
          onValueChange={(overheat) => update({ overheat })}
          disabled={off}
        />
        {settings.overheat ? (
          <Chips
            label="When the temperature reaches"
            options={TEMPERATURES}
            value={String(settings.tempThreshold)}
            onChange={(v) => update({ tempThreshold: Number(v) })}
            disabled={off}
          />
        ) : null}
        <Divider />
        <ToggleRow
          title="SIM card missing"
          value={settings.simMissing}
          onValueChange={(simMissing) => update({ simMissing })}
          disabled={off}
        />
      </Card>

      <Button
        title="Send a test alert"
        variant="secondary"
        icon={<Bell className="h-4.5 w-4.5" />}
        onPress={sendTest}
        disabled={off}
      />

      <p className="text-[13px] leading-relaxed" style={{ color: c.sub }}>
        While MiFi Manager is open, alerts evaluate every polling cycle (10 seconds on Home).
      </p>
    </Screen>
  );
}

/* ---------- Backup & Restore ---------- */

function describeResult(result: RestoreResult): { tone: 'info' | 'warn' | 'danger'; text: string } {
  const lines: string[] = [];
  if (result.applied.length > 0) {
    lines.push(`Restored: ${result.applied.map((s) => SECTION_LABELS[s]).join(', ')}.`);
  }
  for (const skipped of result.skipped) {
    lines.push(`${SECTION_LABELS[skipped.section]} was not restored. ${skipped.reason}`);
  }
  if (result.failed) {
    lines.push(`${SECTION_LABELS[result.failed.section]} failed: ${result.failed.message}`);
  }
  if (result.applied.includes('wifi') || result.applied.includes('dhcp')) {
    lines.push('Devices may need to reconnect.');
  }
  return {
    tone: result.failed ? 'danger' : result.skipped.length > 0 ? 'warn' : 'info',
    text: lines.join('\n\n'),
  };
}

export function BackupView({ onBack }: { onBack: () => void }) {
  const c = useColors();
  const toast = useToast();
  const auth = useAuth();
  const [backups, setBackups] = useState<Backup[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ReturnType<typeof describeResult> | null>(null);
  const [importing, setImporting] = useState(false);
  const [importText, setImportText] = useState('');

  const reload = useCallback(async () => setBackups(await listBackups()), []);
  useEffect(() => {
    void reload();
  }, [reload]);

  async function create() {
    setBusy('create');
    setOutcome(null);
    try {
      await saveBackup(await captureBackup(''));
      await reload();
      toast.success('Backup saved in browser storage');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function startRestore(backup: Backup) {
    setBusy(backup.id);
    setOutcome(null);
    try {
      const current = await readCurrent();
      const sections = diffBackup(backup.data, current);
      if (sections.length === 0) {
        toast.success('The router already matches this backup');
        return;
      }
      const disruptive = sections.includes('wifi') || sections.includes('dhcp');
      confirm({
        title: 'Restore this backup?',
        message:
          `These settings will change:\n\n${sections.map((s) => `• ${SECTION_LABELS[s]}`).join('\n')}` +
          (disruptive ? '\n\nEvery device will be disconnected briefly.' : ''),
        confirmLabel: 'Restore',
        destructive: disruptive,
        onConfirm: async () => {
          setBusy(backup.id);
          try {
            const result = await restoreBackup(backup.data, sections, current);
            setOutcome(describeResult(result));
            auth.setHost(currentHost());
          } finally {
            setBusy(null);
          }
        },
      });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function share(backup: Backup) {
    const text = exportText(backup);
    await navigator.clipboard.writeText(text);
    toast.success('Backup JSON copied to clipboard');
  }

  function remove(backup: Backup) {
    confirm({
      title: 'Delete this backup?',
      message: `“${backup.name}” will be removed from this browser.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: async () => {
        await deleteBackup(backup.id);
        await reload();
      },
    });
  }

  async function runImport() {
    const parsed = parseBackupText(importText);
    if (!parsed) {
      toast.error('That text is not a MiFi Manager backup.');
      return;
    }
    try {
      await saveBackup({ ...parsed, id: Date.now().toString(36) });
      setImportText('');
      setImporting(false);
      await reload();
      toast.success('Backup imported');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <Screen title="Backup & restore" onBack={onBack}>
      <p className="text-sm leading-relaxed" style={{ color: c.sub }}>
        A backup saves the Wi-Fi name and password, channel, APN choice, network mode, LAN and
        connection-check settings. After a factory reset, restore it to put everything back in one
        step.
      </p>

      <Button
        title="Back up current settings"
        icon={<Save className="h-4.5 w-4.5" />}
        onPress={create}
        loading={busy === 'create'}
      />

      {outcome ? <Notice tone={outcome.tone}>{outcome.text}</Notice> : null}

      {backups.length > 0 ? <SectionLabel>Saved backups</SectionLabel> : null}
      {backups.map((backup) => (
        <Card key={backup.id} className="flex flex-col gap-3">
          <div>
            <div className="text-base font-semibold" style={{ color: c.text }}>
              {backup.name}
            </div>
            <div className="text-[13px]" style={{ color: c.sub }}>
              {formatDateTime(backup.createdAt)} · Wi-Fi “{backup.data.wifi.wifissid}”
              {backup.data.apn ? ` · APN ${backup.data.apn.apnname}` : ''}
            </div>
          </div>
          <Button
            title="Restore"
            onPress={() => startRestore(backup)}
            loading={busy === backup.id}
            disabled={busy !== null && busy !== backup.id}
          />
          <div className="grid grid-cols-2 gap-2">
            <Button
              title="Copy JSON"
              variant="secondary"
              icon={<Share2 className="h-4 w-4" />}
              onPress={() => share(backup)}
            />
            <Button
              title="Delete"
              variant="danger"
              icon={<Trash2 className="h-4 w-4" />}
              onPress={() => remove(backup)}
            />
          </div>
        </Card>
      ))}

      <Notice tone="warn">
        Backups contain your Wi-Fi password in plain JSON when exported, so only share them
        somewhere you trust.
      </Notice>

      {importing ? (
        <Card className="flex flex-col gap-4">
          <Field
            label="Paste the backup text"
            value={importText}
            onChangeText={setImportText}
            multiline
            rows={5}
            placeholder='{ "version": 1, ... }'
          />
          <Button title="Import" onPress={runImport} disabled={importText.trim().length === 0} />
          <Button
            title="Cancel"
            variant="secondary"
            onPress={() => {
              setImporting(false);
              setImportText('');
            }}
          />
        </Card>
      ) : (
        <Button
          title="Import a shared backup"
          variant="secondary"
          icon={<Download className="h-4.5 w-4.5" />}
          onPress={() => setImporting(true)}
        />
      )}
    </Screen>
  );
}

/* ---------- About ---------- */

const HIGHLIGHTS = [
  { icon: <Activity className="h-4.5 w-4.5" />, text: 'Live signal, battery, temperature and connected devices' },
  { icon: <Sparkles className="h-4.5 w-4.5" />, text: 'M6 Auto-APN matching & 6-stage Modem Diagnostic Studio' },
  { icon: <Wifi className="h-4.5 w-4.5" />, text: 'Wi-Fi name, password, channel and hotspot on/off' },
  { icon: <Signal className="h-4.5 w-4.5" />, text: 'Network mode, SIM slot, APN and USB tethering' },
  { icon: <Lock className="h-4.5 w-4.5" />, text: 'Security audit & configuration backup/restore' },
];

export function AboutView({ onBack }: { onBack: () => void }) {
  const c = useColors();

  function openExternal(url: string) {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <Screen title="About" onBack={onBack}>
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <div
          className="flex h-[76px] w-[76px] items-center justify-center rounded-[23px]"
          style={{ backgroundColor: c.accent }}
        >
          <div className="flex h-[32px] items-end gap-1">
            {[0.4, 0.6, 0.8, 1].map((h) => (
              <div
                key={h}
                style={{
                  width: 6.5,
                  height: 32 * h,
                  borderRadius: 2,
                  backgroundColor: c.onAccent,
                }}
              />
            ))}
          </div>
        </div>
        <div>
          <div className="text-2xl font-bold tracking-tight" style={{ color: c.text }}>
            {APP_NAME}
          </div>
          <div className="text-sm font-medium" style={{ color: c.accent }}>
            {STUDIO_NAME}
          </div>
          <div className="mt-0.5 text-xs" style={{ color: c.sub }}>
            Version {APP_VERSION}
          </div>
        </div>
      </div>

      <Card className="flex flex-col gap-4">
        <p className="text-[15px] leading-relaxed" style={{ color: c.text }}>
          {APP_NAME} is a clean console for managing 4G MiFi pocket hotspots (HMIFI_X8S1U1W1 / M6),
          remixed with the M6 Auto-APN &amp; Modem Diagnostic Studio for PLMN-aware APN matching and
          live RF diagnostics.
        </p>
        <div className="flex flex-col gap-3">
          {HIGHLIGHTS.map((item) => (
            <div key={item.text} className="flex items-center gap-3">
              <span style={{ color: c.accent }}>{item.icon}</span>
              <span className="text-sm leading-snug" style={{ color: c.sub }}>
                {item.text}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <SectionLabel>Developer</SectionLabel>
      <ListCard>
        <NavRow
          icon={<User className="h-4.5 w-4.5" />}
          title={`Developed by ${DEVELOPER_NAME}`}
          detail="nadun.me"
          onPress={() => openExternal(DEVELOPER_URL)}
          external
          last
        />
      </ListCard>

      <SectionLabel>Source &amp; Releases</SectionLabel>
      <ListCard>
        <NavRow
          icon={<Download className="h-4.5 w-4.5" />}
          title="Check for updates"
          detail="Opens the releases page on GitHub"
          onPress={() => openExternal(RELEASES_URL)}
          external
        />
        <NavRow
          icon={<ExternalLink className="h-4.5 w-4.5" />}
          title="Source code"
          detail="github.com/nadun-dilshan/mifi-manager"
          onPress={() => openExternal(REPO_URL)}
          external
          last
        />
      </ListCard>
    </Screen>
  );
}
