import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Play,
  Radio,
  Search,
  Sparkles,
  Terminal,
  Wifi,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { useToast } from '@mifi/components/toast';
import {
  Button,
  Card,
  LoadGate,
  Notice,
  Pill,
  Row,
  Screen,
  SectionLabel,
} from '@mifi/components/ui';
import { useAction } from '@mifi/hooks/useAction';
import { useRouterData } from '@mifi/hooks/useRouterData';
import { api } from '@mifi/lib/api';
import {
  applyRecommendedApn,
  CARRIER_APN_CATALOG,
  type CarrierApnProfile,
  matchCatalogProfiles,
} from '@mifi/lib/auto-apn';
import {
  type ApiTraceEntry,
  call,
  clearApiTrace,
  getApiTrace,
  onApiTrace,
} from '@mifi/lib/client';
import { type ModemDiagnosticReport, runModemDiagnostics } from '@mifi/lib/diagnostics';
import { APN_AUTH_OPTIONS, errorMessage, signalQuality } from '@mifi/lib/format';
import { useColors } from '@mifi/theme';

const CONSOLE_COMMANDS = [
  'getallstatus',
  'getoverview',
  'getsysinfo',
  'getapninfo',
  'getconnectedsta',
  'getproduceinfo',
  'getwifiinfo',
  'getdhcpinfo',
  'getcondetect',
] as const;

type StudioSubTab = 'diagnostics' | 'auto-apn' | 'console';

export function ModemStudioView({
  onNavigate,
}: {
  onNavigate: (route: string) => void;
}) {
  const c = useColors();
  const toast = useToast();
  const { busy: actionBusy, run } = useAction();

  const [subTab, setSubTab] = useState<StudioSubTab>('diagnostics');
  const [diagRunning, setDiagRunning] = useState(false);
  const [diagStage, setDiagStage] = useState<string>('');
  const [report, setReport] = useState<ModemDiagnosticReport | null>(null);
  const [diagError, setDiagError] = useState<string | null>(null);

  const [apnSearch, setApnSearch] = useState('');
  const [trace, setTrace] = useState<ApiTraceEntry[]>(() => getApiTrace());
  const [selectedCmd, setSelectedCmd] = useState<string>('getallstatus');
  const [consoleOutput, setConsoleOutput] = useState<string>('');
  const [consoleBusy, setConsoleBusy] = useState(false);

  const apnQuery = useRouterData(async () => {
    const [overview, status, apns] = await Promise.all([
      api.overview(),
      api.allStatus(),
      api.apns(),
    ]);
    return { overview, status, apns };
  });

  useEffect(() => {
    return onApiTrace(() => setTrace(getApiTrace()));
  }, []);

  async function executeDiagnostics() {
    if (diagRunning) return;
    setDiagRunning(true);
    setDiagError(null);
    try {
      const res = await runModemDiagnostics((label, idx, total) => {
        setDiagStage(`[${idx}/${total}] ${label}`);
      });
      setReport(res);
      toast.success(`Diagnostic sweep complete · Health score ${res.score}/100`);
    } catch (err) {
      setDiagError(errorMessage(err));
    } finally {
      setDiagRunning(false);
      setDiagStage('');
    }
  }

  useEffect(() => {
    void executeDiagnostics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleApplyProfile(profile: CarrierApnProfile) {
    await run(async () => {
      const currentApns = await api.apns();
      const res = await applyRecommendedApn(profile, currentApns);
      await apnQuery.reload();
      await executeDiagnostics();
      toast.success(
        res.created
          ? `Provisioned & activated "${profile.apnname}" (${profile.apn})`
          : `Switched to existing "${res.activated.apnname}" (${res.activated.apn})`
      );
    });
  }

  async function runConsoleCommand(cmdid: string) {
    setConsoleBusy(true);
    try {
      const res = await call(cmdid);
      setConsoleOutput(JSON.stringify(res, null, 2));
    } catch (err) {
      setConsoleOutput(JSON.stringify({ error: errorMessage(err) }, null, 2));
    } finally {
      setConsoleBusy(false);
    }
  }

  function exportReportJson() {
    if (!report) return;
    const bundle = JSON.stringify(report, null, 2);
    const blob = new Blob([bundle], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `m6-modem-diagnostic-${new Date(report.generatedAt).toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Diagnostic bundle downloaded');
  }

  async function copyReportJson() {
    if (!report) return;
    await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    toast.success('Diagnostic JSON copied');
  }

  const matchedProfiles = useMemo(() => {
    if (!apnQuery.data) return [];
    return matchCatalogProfiles(
      apnQuery.data.overview.IMSI || apnQuery.data.status.imsi,
      apnQuery.data.status.carrier
    );
  }, [apnQuery.data]);

  const filteredCatalog = useMemo(() => {
    const q = apnSearch.trim().toLowerCase();
    if (!q) return CARRIER_APN_CATALOG;
    return CARRIER_APN_CATALOG.filter(
      (p) =>
        p.carrier.toLowerCase().includes(q) ||
        p.apn.toLowerCase().includes(q) ||
        p.mcc.includes(q) ||
        p.mnc.includes(q) ||
        `${p.mcc}-${p.mnc}`.includes(q) ||
        p.country.toLowerCase().includes(q)
    );
  }, [apnSearch]);

  const sig = report ? signalQuality(report.status.signalStrength) : null;

  return (
    <Screen
      title="M6 Modem Studio"
      subtitle="Auto-APN Provisioning & RF Diagnostic Suite"
      refreshing={diagRunning}
      onRefresh={() => {
        void apnQuery.reload();
        void executeDiagnostics();
      }}
    >
      {/* Studio Sub-navigation */}
      <div
        className="grid grid-cols-3 gap-1.5 rounded-[16px] border p-1.5"
        style={{ backgroundColor: c.card, borderColor: c.border }}
      >
        {(
          [
            { id: 'diagnostics', label: 'Diagnostics', icon: <Activity className="h-3.5 w-3.5" /> },
            { id: 'auto-apn', label: 'Auto-APN Lab', icon: <Sparkles className="h-3.5 w-3.5" /> },
            { id: 'console', label: 'API Console', icon: <Terminal className="h-3.5 w-3.5" /> },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-[12px] px-2.5 py-2 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: active ? c.accent : 'transparent',
                color: active ? c.onAccent : c.sub,
              }}
            >
              {tab.icon}
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: MODEM DIAGNOSTICS */}
      {subTab === 'diagnostics' ? (
        <LoadGate
          loading={diagRunning && !report}
          error={diagError}
          hasData={report !== null}
          onRetry={executeDiagnostics}
        >
          {report ? (
            <>
              {/* Score & Telemetry Summary Card */}
              <Card className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="tabular-nums flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-bold"
                      style={{
                        backgroundColor:
                          report.score >= 85
                            ? c.successSoft
                            : report.score >= 60
                              ? c.warnSoft
                              : c.dangerSoft,
                        color:
                          report.score >= 85
                            ? c.success
                            : report.score >= 60
                              ? c.warn
                              : c.danger,
                      }}
                    >
                      {report.score}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold" style={{ color: c.text }}>
                          Modem Health Score
                        </span>
                        <Pill
                          label={
                            report.score >= 85
                              ? 'Optimal'
                              : report.score >= 60
                                ? 'Needs tuning'
                                : 'Attention'
                          }
                          tone={
                            report.score >= 85
                              ? 'success'
                              : report.score >= 60
                                ? 'warn'
                                : 'danger'
                          }
                        />
                      </div>
                      <p className="text-xs" style={{ color: c.sub }}>
                        Sweep completed in {report.durationMs} ms · {report.overview.SYSVER}
                      </p>
                    </div>
                  </div>
                  <div className="flex w-full gap-2 sm:w-auto">
                    <button
                      type="button"
                      onClick={executeDiagnostics}
                      disabled={diagRunning}
                      className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 sm:flex-initial"
                      style={{ backgroundColor: c.accent, color: c.onAccent }}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {diagRunning ? 'Running…' : 'Run Sweep'}
                    </button>
                    <button
                      type="button"
                      onClick={exportReportJson}
                      title="Download diagnostic JSON"
                      className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                      style={{ backgroundColor: c.input, color: c.text }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export
                    </button>
                    <button
                      type="button"
                      onClick={copyReportJson}
                      title="Copy diagnostic JSON"
                      className="flex cursor-pointer items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold"
                      style={{ backgroundColor: c.input, color: c.text }}
                    >
                      <ClipboardCopy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {diagRunning && diagStage ? (
                  <Notice>{diagStage}</Notice>
                ) : null}

                {/* Quick Auto-APN Fix CTA if suboptimal */}
                {report.apnAudit.status !== 'optimal' && report.apnAudit.recommended ? (
                  <Notice
                    tone={report.apnAudit.status === 'mismatch' ? 'danger' : 'warn'}
                    action={{
                      label: `One-Click Fix: Apply ${report.apnAudit.recommended.apnname} (${report.apnAudit.recommended.apn})`,
                      onPress: () => void handleApplyProfile(report.apnAudit.recommended!),
                    }}
                  >
                    {report.apnAudit.summary}
                  </Notice>
                ) : null}
              </Card>

              {/* 6-Stage Diagnostic Matrix */}
              <SectionLabel>6-Stage Diagnostic Matrix</SectionLabel>
              <div className="flex flex-col gap-2.5">
                {report.checks.map((chk) => {
                  const Icon =
                    chk.status === 'pass'
                      ? CheckCircle2
                      : chk.status === 'warn'
                        ? AlertTriangle
                        : XCircle;
                  const toneColor =
                    chk.status === 'pass'
                      ? c.success
                      : chk.status === 'warn'
                        ? c.warn
                        : c.danger;
                  const toneBg =
                    chk.status === 'pass'
                      ? c.successSoft
                      : chk.status === 'warn'
                        ? c.warnSoft
                        : c.dangerSoft;

                  return (
                    <Card key={chk.id} className="flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <div
                            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                            style={{ backgroundColor: toneBg, color: toneColor }}
                          >
                            <Icon className="h-4.5 w-4.5" />
                          </div>
                          <div>
                            <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: c.faint }}>
                              {chk.stage}
                            </div>
                            <div className="text-[15px] font-semibold" style={{ color: c.text }}>
                              {chk.title}
                            </div>
                          </div>
                        </div>
                        <span
                          className="tabular-nums shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold"
                          style={{ backgroundColor: c.input, color: c.text }}
                        >
                          {chk.metric}
                        </span>
                      </div>
                      <p className="text-[13px] leading-relaxed" style={{ color: c.sub }}>
                        {chk.detail}
                      </p>
                      {chk.fixRoute && chk.fixLabel ? (
                        <button
                          type="button"
                          onClick={() => onNavigate(chk.fixRoute!)}
                          className="w-fit cursor-pointer text-xs font-semibold hover:underline"
                          style={{ color: c.accent }}
                        >
                          {chk.fixLabel} →
                        </button>
                      ) : null}
                    </Card>
                  );
                })}
              </div>

              {/* RF & Cellular Engineering Matrix */}
              <SectionLabel>RF &amp; Baseband Telemetry</SectionLabel>
              <Card className="py-1">
                <Row
                  label="Carrier & PLMN"
                  value={`${report.status.carrier || '—'} (${report.apnAudit.plmn.plmn || '—'})`}
                />
                <Row
                  label="Signal RSRP"
                  value={
                    sig?.known
                      ? `${report.status.signalStrength} dBm · ${sig.label}`
                      : 'No reading'
                  }
                  mono
                />
                <Row label="Cell ID" value={report.sys.cellid} mono />
                <Row label="Base Station ID (BSID)" value={report.sys.bsid} mono />
                <Row label="IMEI" value={report.overview.IMEI} mono />
                <Row label="IMSI" value={report.overview.IMSI} mono />
                <Row label="ICCID" value={report.overview.ICCID} mono />
                <Row
                  label="Factory RF Calibration"
                  value={
                    report.produce
                      ? report.produce.calstatus === '1'
                        ? 'Calibrated (Pass)'
                        : 'Uncalibrated'
                      : 'Unavailable'
                  }
                />
                <Row
                  label="Wi-Fi Radio Self-Test"
                  value={
                    report.produce
                      ? report.produce.wificheckstatus === '1'
                        ? 'Passed'
                        : 'Not tested'
                      : 'Unavailable'
                  }
                  last
                />
              </Card>
            </>
          ) : null}
        </LoadGate>
      ) : null}

      {/* SUBTAB 2: M6 AUTO-APN LAB */}
      {subTab === 'auto-apn' ? (
        <LoadGate
          loading={apnQuery.loading}
          error={apnQuery.error}
          hasData={apnQuery.data !== null}
          onRetry={apnQuery.refresh}
        >
          {apnQuery.data ? (
            <>
              <Card className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: c.accent }}>
                      SIM PLMN Detection
                    </div>
                    <h2 className="text-lg font-bold" style={{ color: c.text }}>
                      {apnQuery.data.status.carrier || 'Unknown Carrier'}
                    </h2>
                  </div>
                  <Pill
                    label={
                      report?.apnAudit.status === 'optimal'
                        ? 'APN Optimal'
                        : report?.apnAudit.status === 'suboptimal'
                          ? 'Upgrade Available'
                          : 'Mismatch / Missing'
                    }
                    tone={
                      report?.apnAudit.status === 'optimal'
                        ? 'success'
                        : report?.apnAudit.status === 'suboptimal'
                          ? 'warn'
                          : 'danger'
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl p-2.5" style={{ backgroundColor: c.input }}>
                    <div style={{ color: c.faint }}>SIM IMSI</div>
                    <div className="mt-0.5 font-mono font-semibold" style={{ color: c.text }}>
                      {apnQuery.data.overview.IMSI || apnQuery.data.status.imsi || '—'}
                    </div>
                  </div>
                  <div className="rounded-xl p-2.5" style={{ backgroundColor: c.input }}>
                    <div style={{ color: c.faint }}>Active Router APN</div>
                    <div className="mt-0.5 font-mono font-semibold" style={{ color: c.text }}>
                      {apnQuery.data.apns.apnlist[apnQuery.data.apns.apncurrent]?.apn || 'None'}
                    </div>
                  </div>
                </div>

                {matchedProfiles.length > 0 ? (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-semibold" style={{ color: c.sub }}>
                      Recommended M6 Profile{matchedProfiles.length > 1 ? 's' : ''} for this SIM
                    </div>
                    {matchedProfiles.map((p) => {
                      const activeApn =
                        apnQuery.data?.apns.apnlist[apnQuery.data.apns.apncurrent];
                      const isActive =
                        activeApn?.apn.toLowerCase() === p.apn.toLowerCase() &&
                        activeApn?.pdptype === p.pdptype;
                      return (
                        <div
                          key={`${p.mcc}-${p.mnc}-${p.apn}`}
                          className="flex flex-col gap-2.5 rounded-2xl border p-3.5"
                          style={{ borderColor: c.border, backgroundColor: c.bg }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-semibold" style={{ color: c.text }}>
                                {p.apnname}
                              </div>
                              <div className="font-mono text-xs" style={{ color: c.accent }}>
                                APN: {p.apn} · {p.pdptype} · MCC {p.mcc} / MNC {p.mnc}
                              </div>
                            </div>
                            {isActive ? <Pill label="Active" tone="success" /> : null}
                          </div>
                          <p className="text-xs leading-relaxed" style={{ color: c.sub }}>
                            {p.notes}
                          </p>
                          {!isActive ? (
                            <Button
                              title="Auto-Provision & Activate"
                              onPress={() => handleApplyProfile(p)}
                              loading={actionBusy}
                              icon={<Sparkles className="h-4 w-4" />}
                            />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <Notice tone="warn">
                    No automatic catalog match found for this SIM IMSI. Browse the global catalog
                    below or add a custom APN in Settings → APN.
                  </Notice>
                )}
              </Card>

              <Notice tone="info">
                Smart Provisioning: M6 Auto-APN checks whether the profile already exists on the
                router before writing, avoiding duplicate entries since the firmware cannot delete
                stored APNs.
              </Notice>

              <SectionLabel>Global M6 Carrier APN Catalog</SectionLabel>
              <Card className="flex flex-col gap-3">
                <div
                  className="flex items-center gap-2 rounded-xl px-3 py-2"
                  style={{ backgroundColor: c.input }}
                >
                  <Search className="h-4 w-4 shrink-0" style={{ color: c.faint }} />
                  <input
                    type="text"
                    value={apnSearch}
                    onChange={(e) => setApnSearch(e.target.value)}
                    placeholder="Filter by carrier, country, APN, or MCC-MNC (e.g. 413-02)…"
                    className="w-full bg-transparent text-sm outline-none"
                    style={{ color: c.text }}
                  />
                </div>
                <div className="flex flex-col divide-y" style={{ borderColor: c.border }}>
                  {filteredCatalog.map((p) => {
                    const authLabel =
                      APN_AUTH_OPTIONS.find((a) => a.value === p.auth)?.label ?? 'None';
                    return (
                      <div
                        key={`${p.mcc}-${p.mnc}-${p.apn}`}
                        className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1"
                        style={{ borderColor: c.border }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-semibold" style={{ color: c.text }}>
                                {p.carrier}
                              </span>
                              <span
                                className="rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold"
                                style={{ backgroundColor: c.input, color: c.sub }}
                              >
                                {p.mcc}-{p.mnc}
                              </span>
                            </div>
                            <div className="font-mono text-xs" style={{ color: c.sub }}>
                              {p.apn} · {p.pdptype} · Auth: {authLabel}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void handleApplyProfile(p)}
                            className="shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
                            style={{ backgroundColor: c.accentSoft, color: c.accent }}
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {filteredCatalog.length === 0 ? (
                    <p className="py-6 text-center text-sm" style={{ color: c.faint }}>
                      No matching carrier profiles found.
                    </p>
                  ) : null}
                </div>
              </Card>
            </>
          ) : null}
        </LoadGate>
      ) : null}

      {/* SUBTAB 3: API CONSOLE */}
      {subTab === 'console' ? (
        <>
          <SectionLabel>himiapi/json Command Console</SectionLabel>
          <Card className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              {CONSOLE_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => {
                    setSelectedCmd(cmd);
                    void runConsoleCommand(cmd);
                  }}
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor: selectedCmd === cmd ? c.accent : c.input,
                    color: selectedCmd === cmd ? c.onAccent : c.text,
                  }}
                >
                  {cmd}
                </button>
              ))}
            </div>
            <Button
              title={consoleBusy ? 'Sending…' : `Execute POST /himiapi/json (${selectedCmd})`}
              onPress={() => void runConsoleCommand(selectedCmd)}
              loading={consoleBusy}
              icon={<Radio className="h-4 w-4" />}
            />
            {consoleOutput ? (
              <pre
                className="max-h-64 overflow-auto rounded-xl p-3 font-mono text-xs leading-relaxed"
                style={{ backgroundColor: c.input, color: c.text }}
              >
                {consoleOutput}
              </pre>
            ) : null}
          </Card>

          <div className="flex items-center justify-between">
            <SectionLabel>Live Serialized Queue Trace ({trace.length})</SectionLabel>
            {trace.length > 0 ? (
              <button
                type="button"
                onClick={clearApiTrace}
                className="cursor-pointer text-xs font-semibold hover:underline"
                style={{ color: c.sub }}
              >
                Clear log
              </button>
            ) : null}
          </div>
          <Card className="flex flex-col divide-y py-1" style={{ borderColor: c.border }}>
            {trace.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm" style={{ color: c.faint }}>
                <Wifi className="h-4 w-4" />
                <span>No API requests recorded yet.</span>
              </div>
            ) : (
              trace.slice(0, 20).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  style={{ borderColor: c.border }}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: entry.reply === 'ok' ? c.success : c.danger,
                      }}
                    />
                    <span className="truncate font-mono font-semibold" style={{ color: c.text }}>
                      {entry.cmdid}
                    </span>
                  </div>
                  <div className="tabular-nums flex shrink-0 items-center gap-3" style={{ color: c.sub }}>
                    <span>{entry.reply}</span>
                    <span>{entry.durationMs} ms</span>
                  </div>
                </div>
              ))
            )}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
