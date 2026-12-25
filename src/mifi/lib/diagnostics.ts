import { api } from './api';
import { analyzeApnHealth, type ApnAuditResult } from './auto-apn';
import { passwordIsOneOf } from './client';
import { signalQuality, toNumber } from './format';
import { DEFAULT_ADMIN_PASSWORDS, securityIssues, type SecurityIssue } from './security';
import type {
  AllStatus,
  ApnInfo,
  ConDetect,
  ConnectedDevice,
  NetworkMode,
  Overview,
  ProduceInfo,
  RouterConfig,
  SysInfo,
  WifiInfo,
} from './types';

export type CheckSeverity = 'pass' | 'warn' | 'fail';

export interface DiagnosticCheck {
  id: string;
  stage: string;
  title: string;
  status: CheckSeverity;
  metric: string;
  detail: string;
  fixRoute?: string;
  fixLabel?: string;
}

export interface ModemDiagnosticReport {
  generatedAt: number;
  durationMs: number;
  score: number;
  overview: Overview;
  sys: SysInfo;
  status: AllStatus;
  config: RouterConfig;
  networkMode: NetworkMode;
  wifi: WifiInfo;
  apns: ApnInfo;
  conDetect: ConDetect;
  produce: ProduceInfo | null;
  devices: ConnectedDevice[];
  apnAudit: ApnAuditResult;
  security: SecurityIssue[];
  checks: DiagnosticCheck[];
}

export async function runModemDiagnostics(
  onStage?: (stageLabel: string, index: number, total: number) => void
): Promise<ModemDiagnosticReport> {
  const started = performance.now();
  const total = 6;

  onStage?.('Reading modem & SIM identity…', 1, total);
  const config = await api.config();
  const overview = await api.overview();

  onStage?.('Polling RF signal & thermal telemetry…', 2, total);
  const status = await api.allStatus();
  const sys = await api.sysInfo();

  onStage?.('Inspecting APN & network mode…', 3, total);
  const apns = await api.apns();
  const networkMode = await api.networkMode();

  onStage?.('Checking backhaul watchdog & Wi-Fi…', 4, total);
  const conDetect = await api.conDetect();
  const wifi = await api.wifi();

  onStage?.('Reading factory radio calibration…', 5, total);
  const produce = await api.produceInfo().catch(() => null);

  onStage?.('Auditing connected stations & security…', 6, total);
  const devices = await api.devices().catch(() => []);

  const durationMs = Math.round(performance.now() - started);
  const apnAudit = analyzeApnHealth(overview.IMSI || status.imsi, status.carrier, apns);
  const security = securityIssues({
    adminPasswordIsDefault: passwordIsOneOf(DEFAULT_ADMIN_PASSWORDS),
    wifi,
  });

  const checks: DiagnosticCheck[] = [];

  // 1. Transport & Firmware
  checks.push({
    id: 'transport',
    stage: 'API Transport',
    title: 'Router JSON API & Session',
    status: durationMs < 2500 ? 'pass' : 'warn',
    metric: `${durationMs} ms`,
    detail: `Firmware ${overview.SYSVER || 'Unknown'} · Hardware ${overview.HWVER || 'M6'}`,
  });

  // 2. SIM & PLMN
  const simReady = status.simCardState !== 'invalid';
  checks.push({
    id: 'sim',
    stage: 'SIM & Identity',
    title: 'SIM Card & IMSI Registration',
    status: simReady ? 'pass' : 'fail',
    metric: simReady ? apnAudit.plmn.plmn || 'Ready' : 'No SIM',
    detail: simReady
      ? `${status.carrier || 'Carrier'} · IMSI ${overview.IMSI || status.imsi || '—'}`
      : 'SIM card is missing or unreadable. Reseat the SIM card and check slot selection.',
    fixRoute: simReady ? undefined : '/settings/mobile',
    fixLabel: simReady ? undefined : 'Open Mobile Network',
  });

  // 3. RF Signal & Cell Attachment
  const sig = signalQuality(status.signalStrength);
  const sigStatus: CheckSeverity = !sig.known || sig.level <= 1 ? 'fail' : sig.level === 2 ? 'warn' : 'pass';
  checks.push({
    id: 'rf',
    stage: 'LTE RF Link',
    title: 'Signal Strength & Cell Tower',
    status: sigStatus,
    metric: sig.known ? `${status.signalStrength} dBm (${sig.label})` : 'No reading',
    detail: `Cell ${sys.cellid || '—'} · BSID ${sys.bsid || '—'} · Mode ${
      networkMode.netmode === '1' ? '4G only' : networkMode.netmode === '2' ? '3G only' : 'Auto 4G/3G'
    }`,
    fixRoute: sigStatus === 'pass' ? undefined : '/signal',
    fixLabel: sigStatus === 'pass' ? undefined : 'Open Signal Finder',
  });

  // 4. M6 Auto-APN Alignment
  const apnSeverity: CheckSeverity =
    apnAudit.status === 'optimal'
      ? 'pass'
      : apnAudit.status === 'suboptimal'
        ? 'warn'
        : 'fail';
  checks.push({
    id: 'apn',
    stage: 'M6 Auto-APN',
    title: 'APN & PLMN Alignment',
    status: apnSeverity,
    metric: apnAudit.activeApn ? `${apnAudit.activeApn.apn} (${apnAudit.activeApn.pdptype})` : 'None',
    detail: apnAudit.summary,
    fixRoute: apnSeverity === 'pass' ? undefined : '/settings/apn',
    fixLabel: apnSeverity === 'pass' ? undefined : 'Review Auto-APN',
  });

  // 5. Backhaul & Watchdog
  const online = status.internetState === 'connected';
  const watchdogOn = conDetect.state === '1';
  const backhaulSeverity: CheckSeverity = !online ? 'fail' : !watchdogOn ? 'warn' : 'pass';
  checks.push({
    id: 'backhaul',
    stage: 'Backhaul',
    title: 'Packet Data & Connection Check',
    status: backhaulSeverity,
    metric: online ? `WAN ${overview.WANIP || 'Assigned'}` : 'Disconnected',
    detail: watchdogOn
      ? `Watchdog active (${[conDetect.ipaddr1, conDetect.ipaddr2, conDetect.ipaddr3].filter(Boolean).join(', ')})`
      : 'Connection watchdog is disabled; dropped links will not auto-recover.',
    fixRoute: watchdogOn ? undefined : '/settings/connection',
    fixLabel: watchdogOn ? undefined : 'Configure Watchdog',
  });

  // 6. Hardware, Thermal & Security
  const temp = toNumber(sys.cputemp);
  const bat = toNumber(sys.batcap);
  const calOk = !produce || (produce.calstatus === '1' && produce.wificheckstatus === '1');
  const hwIssues = security.length > 0 || (temp !== null && temp >= 80) || (bat !== null && bat <= 15) || !calOk;
  checks.push({
    id: 'hardware',
    stage: 'Hardware & Security',
    title: 'Thermal, RF Calibration & Security',
    status: security.some((s) => s.severity === 'high') || !calOk ? 'fail' : hwIssues ? 'warn' : 'pass',
    metric: `${temp ?? '—'}°C · ${bat ?? '—'}% bat`,
    detail: `${calOk ? 'RF calibrated & Wi-Fi passed' : 'Factory calibration warning'} · ${
      security.length === 0 ? 'Security checks passed' : `${security.length} security issue(s)`
    }`,
    fixRoute: security.length > 0 ? '/security' : undefined,
    fixLabel: security.length > 0 ? 'Open Security Check' : undefined,
  });

  const weights = { pass: 100, warn: 60, fail: 15 };
  const score = Math.round(
    checks.reduce((sum, item) => sum + weights[item.status], 0) / checks.length
  );

  return {
    generatedAt: Date.now(),
    durationMs,
    score,
    overview,
    sys,
    status,
    config,
    networkMode,
    wifi,
    apns,
    conDetect,
    produce,
    devices,
    apnAudit,
    security,
    checks,
  };
}
