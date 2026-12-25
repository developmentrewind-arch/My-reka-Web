import { CheckCircle2, Circle, Plus, QrCode, Share2, Sparkles } from 'lucide-react';
import { useState } from 'react';

import { QrCode as QrCodeSvg } from '@mifi/components/QrCode';
import { useToast } from '@mifi/components/toast';
import {
  Button,
  Card,
  Chips,
  Field,
  ListCard,
  LoadGate,
  Notice,
  Row,
  Screen,
  SectionLabel,
  ToggleRow,
} from '@mifi/components/ui';
import { useAuth } from '@mifi/context/auth';
import { confirm, useAction } from '@mifi/hooks/useAction';
import { useDraft } from '@mifi/hooks/useDraft';
import { useRouterData } from '@mifi/hooks/useRouterData';
import { api } from '@mifi/lib/api';
import { analyzeApnHealth, applyRecommendedApn } from '@mifi/lib/auto-apn';
import { replaceHost } from '@mifi/lib/client';
import {
  APN_AUTH_OPTIONS,
  compareIp,
  isIPv4,
  isNetmask,
  NETWORK_MODE_OPTIONS,
  PDP_OPTIONS,
  sameSubnet,
  WIFI_AUTH_OPTIONS,
  WIFI_CHANNELS,
} from '@mifi/lib/format';
import type { Apn, ConDetect, DhcpInfo } from '@mifi/lib/types';
import { wifiQrPayload } from '@mifi/lib/wifi-qr';
import { useColors } from '@mifi/theme';

/* ---------- Wi-Fi Hotspot ---------- */

export function WifiView({
  onBack,
  onNavigate,
}: {
  onBack: () => void;
  onNavigate: (r: string) => void;
}) {
  const { data, error, loading, refreshing, refresh, reload } = useRouterData(api.wifi);
  const { draft, dirty, patch, commit } = useDraft(data);
  const { busy, run } = useAction();
  const [hotspotOn, setHotspotOn] = useState<boolean | null>(null);
  const isOn = hotspotOn ?? data?.wifistate === 'open';

  const secured = draft ? draft.wifiauth !== '0' : false;
  const ssidError =
    draft && (draft.wifissid.length === 0 || draft.wifissid.length > 32)
      ? 'Use 1 to 32 characters.'
      : null;
  const passError =
    draft && secured && (draft.wifipass.length < 8 || draft.wifipass.length > 32)
      ? 'Use 8 to 32 characters.'
      : null;

  const authOptions = WIFI_AUTH_OPTIONS.some((o) => o.value === draft?.wifiauth)
    ? WIFI_AUTH_OPTIONS
    : [...WIFI_AUTH_OPTIONS, { value: draft?.wifiauth ?? '', label: `Mode ${draft?.wifiauth}` }];
  const channels = WIFI_CHANNELS.includes(draft?.wifichan ?? '1')
    ? WIFI_CHANNELS
    : [draft?.wifichan ?? '', ...WIFI_CHANNELS];

  function toggleHotspot(next: boolean) {
    if (next) {
      setHotspotOn(true);
      void run(api.openWifi, 'Wi-Fi hotspot turned on').then((ok) => {
        if (!ok) setHotspotOn(null);
        void reload();
      });
      return;
    }
    confirm({
      title: 'Turn off the Wi-Fi hotspot?',
      message:
        'Every device, including this one, will be disconnected. On physical hardware, use the button on the router or USB to turn it back on.',
      confirmLabel: 'Turn off',
      destructive: true,
      onConfirm: () => {
        setHotspotOn(false);
        void run(api.closeWifi, 'Wi-Fi hotspot turned off').then((ok) => {
          if (!ok) setHotspotOn(null);
          void reload();
        });
      },
    });
  }

  function save() {
    if (!draft) return;
    confirm({
      title: 'Apply Wi-Fi changes?',
      message:
        'Connected devices may be disconnected and need to rejoin using the new details.',
      confirmLabel: 'Apply',
      onConfirm: () =>
        run(async () => {
          await api.setWifi(draft);
          commit(draft);
        }, 'Wi-Fi settings saved'),
    });
  }

  return (
    <Screen title="Wi-Fi hotspot" onBack={onBack} refreshing={refreshing} onRefresh={refresh}>
      <LoadGate loading={loading} error={error} hasData={draft !== null} onRetry={refresh}>
        {draft ? (
          <>
            <Card>
              <ToggleRow
                title="Wi-Fi hotspot"
                detail={isOn ? 'Devices can connect' : 'The hotspot is off'}
                value={isOn}
                onValueChange={toggleHotspot}
                disabled={busy}
              />
            </Card>

            <Card className="flex flex-col gap-4">
              <Field
                label="Network name (SSID)"
                value={draft.wifissid}
                onChangeText={(wifissid) => patch({ wifissid })}
                error={ssidError}
                maxLength={32}
              />
              <Chips
                label="Security"
                options={authOptions}
                value={draft.wifiauth}
                onChange={(wifiauth) => patch({ wifiauth })}
              />
              {secured ? (
                <Field
                  label="Wi-Fi password"
                  value={draft.wifipass}
                  onChangeText={(wifipass) => patch({ wifipass })}
                  error={passError}
                  secret
                  maxLength={32}
                />
              ) : (
                <Notice tone="warn">
                  An open network lets anyone nearby connect and use your mobile data.
                </Notice>
              )}
              <Chips
                label="Channel"
                options={channels.map((value) => ({ value, label: value }))}
                value={draft.wifichan}
                onChange={(wifichan) => patch({ wifichan })}
              />
              <ToggleRow
                title="Broadcast network name"
                detail="When off, the network is hidden and must be joined by typing its name."
                value={draft.wifibrocast}
                onValueChange={(wifibrocast) => patch({ wifibrocast })}
              />
            </Card>

            <Button
              title="Share with a QR code"
              variant="secondary"
              icon={<QrCode className="h-4.5 w-4.5" />}
              onPress={() => onNavigate('/settings/wifi-share')}
            />

            <Button
              title="Save changes"
              onPress={save}
              loading={busy}
              disabled={!dirty || ssidError !== null || passError !== null}
            />
          </>
        ) : null}
      </LoadGate>
    </Screen>
  );
}

/* ---------- Share Wi-Fi ---------- */

export function WifiShareView({ onBack }: { onBack: () => void }) {
  const c = useColors();
  const toast = useToast();
  const { data: wifi, error, loading, refreshing, refresh } = useRouterData(api.wifi);
  const [revealed, setRevealed] = useState(false);

  const open = wifi?.wifiauth === '0';

  async function copyPassword() {
    if (!wifi || open) return;
    await navigator.clipboard.writeText(wifi.wifipass);
    toast.success('Wi-Fi password copied');
  }

  async function shareAsText() {
    if (!wifi) return;
    const text = [
      `Wi-Fi: ${wifi.wifissid}`,
      open ? 'No password needed' : `Password: ${wifi.wifipass}`,
    ].join('\n');
    if (navigator.share) {
      try {
        await navigator.share({ title: wifi.wifissid, text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(text);
    toast.success('Wi-Fi details copied to clipboard');
  }

  return (
    <Screen title="Share Wi-Fi" onBack={onBack} refreshing={refreshing} onRefresh={refresh}>
      <LoadGate loading={loading} error={error} hasData={wifi !== null} onRetry={refresh}>
        {wifi ? (
          <>
            {wifi.wifistate !== 'open' ? (
              <Notice tone="warn">
                The Wi-Fi hotspot is switched off, so nobody can join right now.
              </Notice>
            ) : null}

            <Card className="flex flex-col items-center gap-4">
              <div className="overflow-hidden rounded-[14px] bg-white p-1.5 shadow-xs">
                <QrCodeSvg value={wifiQrPayload(wifi)} size={240} />
              </div>
              <div className="text-center">
                <div className="text-xl font-bold" style={{ color: c.text }}>
                  {wifi.wifissid}
                </div>
                <p className="mt-1 text-sm" style={{ color: c.sub }}>
                  Point a phone&apos;s camera at the code to join. No typing needed.
                </p>
              </div>
            </Card>

            <Card className="py-1">
              <Row label="Network name" value={wifi.wifissid} />
              {open ? (
                <Row label="Password" value="None (open network)" last />
              ) : (
                <div className="flex items-center justify-between gap-4 py-3">
                  <button
                    type="button"
                    onClick={() => setRevealed((r) => !r)}
                    className="cursor-pointer text-[15px] hover:underline"
                    style={{ color: c.sub }}
                  >
                    Password ({revealed ? 'click to hide' : 'click to show'})
                  </button>
                  <button
                    type="button"
                    onClick={copyPassword}
                    className="cursor-pointer font-mono text-[15px] font-medium hover:underline"
                    style={{ color: c.text }}
                  >
                    {revealed ? wifi.wifipass : '••••••••'}
                  </button>
                </div>
              )}
            </Card>

            {!wifi.wifibrocast ? (
              <Notice>
                This network is hidden. The code still works, but some older phones need the name
                typed in by hand.
              </Notice>
            ) : null}

            <Button
              title="Copy / Share as text"
              variant="secondary"
              icon={<Share2 className="h-4.5 w-4.5" />}
              onPress={shareAsText}
            />
          </>
        ) : null}
      </LoadGate>
    </Screen>
  );
}

/* ---------- Mobile Network ---------- */

const SIM_SWITCH_MS = 1800;

async function loadMobile() {
  const config = await api.config();
  const mode = await api.networkMode();
  const sim = await api.sim();
  const usb = await api.usbTether();
  return { config, mode, sim, usb };
}

export function MobileView({ onBack }: { onBack: () => void }) {
  const c = useColors();
  const { data, error, loading, refreshing, refresh, reload } = useRouterData(loadMobile);
  const modeAction = useAction();
  const simAction = useAction();
  const usbAction = useAction();

  const [mode, setMode] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [simPassword, setSimPassword] = useState('');
  const [usbOn, setUsbOn] = useState<boolean | null>(null);

  const currentMode = data?.mode.netmode ?? '0';
  const selectedMode = mode ?? currentMode;
  const currentSlot = data?.sim.simset ?? 0;
  const selectedSlot = slot ?? currentSlot;
  const simCount = data?.config.simnum ?? 1;
  const usbEnabled = usbOn ?? data?.usb.usbstatus === '1';

  const modeOptions = NETWORK_MODE_OPTIONS.some((o) => o.value === currentMode)
    ? NETWORK_MODE_OPTIONS
    : [...NETWORK_MODE_OPTIONS, { value: currentMode, label: `Mode ${currentMode}` }];
  const simOptions = Array.from({ length: simCount }, (_, i) => ({
    value: String(i),
    label: `SIM ${i + 1}`,
  }));
  const needsSimPassword =
    simCount > 1 && data?.config.simhaspwd === true && selectedSlot === 0 && currentSlot !== 0;

  function applyMode() {
    confirm({
      title: 'Change network mode?',
      message: 'Mobile data will drop briefly while the router reconnects.',
      confirmLabel: 'Apply',
      onConfirm: async () => {
        const ok = await modeAction.run(
          () => api.setNetworkMode(selectedMode),
          'Network mode changed'
        );
        if (ok) {
          await reload();
          setMode(null);
        }
      },
    });
  }

  function applySim() {
    confirm({
      title: `Switch to SIM ${selectedSlot + 1}?`,
      message: 'Mobile data will be unavailable briefly while the router switches.',
      confirmLabel: 'Switch',
      onConfirm: async () => {
        const ok = await simAction.run(async () => {
          await api.setSim(selectedSlot, needsSimPassword ? simPassword : (data?.sim.spassw ?? ''));
          await new Promise((resolve) => setTimeout(resolve, SIM_SWITCH_MS));
        }, 'SIM switched');
        if (ok) {
          await reload();
          setSlot(null);
          setSimPassword('');
        }
      },
    });
  }

  function toggleUsb(next: boolean) {
    setUsbOn(next);
    void usbAction
      .run(() => api.setUsbTether(next), next ? 'USB tethering on' : 'USB tethering off')
      .then(async (ok) => {
        if (ok) await reload();
        setUsbOn(null);
      });
  }

  return (
    <Screen title="Mobile network" onBack={onBack} refreshing={refreshing} onRefresh={refresh}>
      <LoadGate loading={loading} error={error} hasData={data !== null} onRetry={refresh}>
        <Card className="flex flex-col gap-4">
          <Chips
            label="Network mode"
            options={modeOptions}
            value={selectedMode}
            onChange={setMode}
            disabled={modeAction.busy}
          />
          <p className="text-[13px] leading-relaxed" style={{ color: c.sub }}>
            Auto picks the best available network. Locking to 4G or 3G can help where one of them
            is unstable.
          </p>
          {selectedMode !== currentMode ? (
            <Button title="Apply network mode" onPress={applyMode} loading={modeAction.busy} />
          ) : null}
        </Card>

        {simCount > 1 ? (
          <Card className="flex flex-col gap-4">
            <Chips
              label="SIM card"
              options={simOptions}
              value={String(selectedSlot)}
              onChange={(value) => setSlot(Number(value))}
              disabled={simAction.busy}
            />
            <p className="text-[13px]" style={{ color: c.sub }}>
              In use now: SIM {(data?.sim.simcurrent ?? 0) + 1}
            </p>
            {needsSimPassword ? (
              <Field
                label="SIM password"
                value={simPassword}
                onChangeText={setSimPassword}
                secret
              />
            ) : null}
            {simAction.busy ? <Notice>Switching SIM…</Notice> : null}
            {selectedSlot !== currentSlot ? (
              <Button
                title={`Switch to SIM ${selectedSlot + 1}`}
                onPress={applySim}
                loading={simAction.busy}
                disabled={needsSimPassword && simPassword.length === 0}
              />
            ) : null}
          </Card>
        ) : null}

        <Card>
          <ToggleRow
            title="USB tethering"
            detail="Share the mobile connection with a computer over the USB cable."
            value={usbEnabled}
            onValueChange={toggleUsb}
            disabled={usbAction.busy}
          />
        </Card>
      </LoadGate>
    </Screen>
  );
}

/* ---------- APN (Enhanced with M6 Auto-APN) ---------- */

function pdpLabel(pdptype: string): string {
  return PDP_OPTIONS.find((o) => o.value === pdptype)?.label ?? pdptype;
}

const EMPTY_APN_FORM = {
  apnname: '',
  apn: '',
  pdptype: 'IP',
  auth: '0',
  username: '',
  passw: '',
  proxy: '',
  port: '',
};

async function loadApnScreen() {
  const [apns, overview, status] = await Promise.all([
    api.apns(),
    api.overview(),
    api.allStatus(),
  ]);
  return { apns, overview, status };
}

export function ApnView({
  onBack,
  onNavigate,
}: {
  onBack: () => void;
  onNavigate: (r: string) => void;
}) {
  const c = useColors();
  const toast = useToast();
  const { data, error, loading, refreshing, refresh, reload } = useRouterData(loadApnScreen);
  const { busy, run } = useAction();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_APN_FORM);

  const apnInfo = data?.apns;
  const list = apnInfo?.apnlist ?? [];
  const currentIndex = apnInfo?.apncurrent ?? -1;
  const current: Apn | undefined = list[currentIndex];

  const audit =
    data && apnInfo
      ? analyzeApnHealth(data.overview.IMSI || data.status.imsi, data.status.carrier, apnInfo)
      : null;

  const portError =
    form.port.length > 0 && !/^\d{1,5}$/.test(form.port) ? 'Enter a port number.' : null;
  const canCreate = form.apnname.trim().length > 0 && form.apn.trim().length > 0 && !portError;

  function select(apn: Apn, index: number) {
    if (index === currentIndex || busy) return;
    confirm({
      title: `Use “${apn.apnname}”?`,
      message: `Mobile data will reconnect using the access point “${apn.apn}”.`,
      confirmLabel: 'Use this APN',
      onConfirm: async () => {
        const ok = await run(() => api.useApn(apn), 'APN changed');
        if (ok) await reload();
      },
    });
  }

  async function create() {
    const apn: Apn = {
      id: '0',
      apnname: form.apnname.trim(),
      apn: form.apn.trim(),
      pdptype: form.pdptype,
      mmc: current?.mmc ?? '-1',
      mnc: current?.mnc ?? '-1',
      auth: form.auth,
      username: form.auth === '0' ? '' : form.username,
      passw: form.auth === '0' ? '' : form.passw,
      proxy: form.proxy.trim(),
      port: form.port.trim(),
    };
    const ok = await run(() => api.createApn(apn), 'APN added');
    if (ok) {
      setAdding(false);
      setForm(EMPTY_APN_FORM);
      await reload();
    }
  }

  async function applyAutoMatch() {
    if (!audit?.recommended || !apnInfo) return;
    await run(async () => {
      const res = await applyRecommendedApn(audit.recommended!, apnInfo);
      await reload();
      toast.success(
        res.created
          ? `Provisioned & activated ${audit.recommended!.apnname}`
          : `Activated ${res.activated.apnname}`
      );
    });
  }

  return (
    <Screen title="APN" onBack={onBack} refreshing={refreshing} onRefresh={refresh}>
      <LoadGate loading={loading} error={error} hasData={data !== null} onRetry={refresh}>
        {audit ? (
          <Card className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4.5 w-4.5" style={{ color: c.accent }} />
                <span className="text-sm font-semibold" style={{ color: c.text }}>
                  M6 Auto-APN Advisor
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/studio')}
                className="cursor-pointer text-xs font-semibold hover:underline"
                style={{ color: c.accent }}
              >
                Open Catalog →
              </button>
            </div>
            <p className="text-[13px] leading-relaxed" style={{ color: c.sub }}>
              {audit.summary}
            </p>
            {audit.status !== 'optimal' && audit.recommended ? (
              <Button
                title={`Apply ${audit.recommended.apnname} (${audit.recommended.apn})`}
                onPress={applyAutoMatch}
                loading={busy}
                icon={<Sparkles className="h-4 w-4" />}
              />
            ) : null}
          </Card>
        ) : null}

        <SectionLabel>Access points</SectionLabel>
        {list.length === 0 ? (
          <Card>
            <p className="text-[15px]" style={{ color: c.sub }}>
              The router has no APNs for this SIM.
            </p>
          </Card>
        ) : (
          <ListCard>
            {list.map((apn, index) => {
              const selected = index === currentIndex;
              return (
                <button
                  key={`${apn.id}-${index}`}
                  type="button"
                  onClick={() => select(apn, index)}
                  className="flex w-full cursor-pointer items-center gap-3 p-4 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
                  style={{
                    borderBottom: index === list.length - 1 ? 'none' : `1px solid ${c.border}`,
                  }}
                >
                  {selected ? (
                    <CheckCircle2 className="h-5.5 w-5.5 shrink-0" style={{ color: c.accent }} />
                  ) : (
                    <Circle className="h-5.5 w-5.5 shrink-0" style={{ color: c.faint }} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-semibold" style={{ color: c.text }}>
                      {apn.apnname}
                    </div>
                    <div className="text-[13px]" style={{ color: c.sub }}>
                      {apn.apn} · {pdpLabel(apn.pdptype)}
                    </div>
                  </div>
                  {selected ? (
                    <span className="text-xs font-bold" style={{ color: c.accent }}>
                      IN USE
                    </span>
                  ) : null}
                </button>
              );
            })}
          </ListCard>
        )}

        {adding ? (
          <>
            <SectionLabel>New APN</SectionLabel>
            <Card className="flex flex-col gap-4">
              <Notice tone="warn">
                The router offers no way to delete an APN afterwards, so add only ones you need.
              </Notice>
              <Field
                label="Name"
                value={form.apnname}
                onChangeText={(apnname) => setForm((f) => ({ ...f, apnname }))}
                placeholder="My operator"
              />
              <Field
                label="APN"
                value={form.apn}
                onChangeText={(apn) => setForm((f) => ({ ...f, apn }))}
                placeholder="internet"
              />
              <Chips
                label="IP type"
                options={PDP_OPTIONS}
                value={form.pdptype}
                onChange={(pdptype) => setForm((f) => ({ ...f, pdptype }))}
              />
              <Chips
                label="Authentication"
                options={APN_AUTH_OPTIONS}
                value={form.auth}
                onChange={(auth) => setForm((f) => ({ ...f, auth }))}
              />
              {form.auth !== '0' ? (
                <>
                  <Field
                    label="Username"
                    value={form.username}
                    onChangeText={(username) => setForm((f) => ({ ...f, username }))}
                  />
                  <Field
                    label="Password"
                    value={form.passw}
                    onChangeText={(passw) => setForm((f) => ({ ...f, passw }))}
                    secret
                  />
                </>
              ) : null}
              <Field
                label="Proxy (optional)"
                value={form.proxy}
                onChangeText={(proxy) => setForm((f) => ({ ...f, proxy }))}
              />
              <Field
                label="Port (optional)"
                value={form.port}
                onChangeText={(port) => setForm((f) => ({ ...f, port }))}
                error={portError}
              />
              <Button title="Add APN" onPress={create} loading={busy} disabled={!canCreate} />
              <Button
                title="Cancel"
                variant="secondary"
                onPress={() => {
                  setAdding(false);
                  setForm(EMPTY_APN_FORM);
                }}
                disabled={busy}
              />
            </Card>
          </>
        ) : (
          <Button
            title="Add an APN"
            variant="secondary"
            icon={<Plus className="h-4.5 w-4.5" />}
            onPress={() => setAdding(true)}
          />
        )}
      </LoadGate>
    </Screen>
  );
}

/* ---------- Connection Check ---------- */

const ADDRESS = /^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/;

function addressError(value: string): string | null {
  return ADDRESS.test(value.trim()) ? null : 'Enter an IP address or host name.';
}

export function ConnectionView({ onBack }: { onBack: () => void }) {
  const c = useColors();
  const { data, error, loading, refreshing, refresh } = useRouterData(api.conDetect);
  const { draft, dirty, patch, commit } = useDraft(data);
  const { busy, run } = useAction();

  const errors = draft
    ? [addressError(draft.ipaddr1), addressError(draft.ipaddr2), addressError(draft.ipaddr3)]
    : [null, null, null];
  const valid = errors.every((e) => e === null);

  function save() {
    if (!draft) return;
    const cleaned: ConDetect = {
      ...draft,
      ipaddr1: draft.ipaddr1.trim(),
      ipaddr2: draft.ipaddr2.trim(),
      ipaddr3: draft.ipaddr3.trim(),
    };
    void run(async () => {
      await api.setConDetect(cleaned);
      commit(cleaned);
    }, 'Connection check saved');
  }

  return (
    <Screen title="Connection check" onBack={onBack} refreshing={refreshing} onRefresh={refresh}>
      <LoadGate loading={loading} error={error} hasData={draft !== null} onRetry={refresh}>
        {draft ? (
          <>
            <Card>
              <ToggleRow
                title="Connection check"
                detail="The router regularly tests these addresses to notice when mobile data has dropped."
                value={draft.state === '1'}
                onValueChange={(on) => patch({ state: on ? '1' : '0' })}
              />
            </Card>
            <Card className="flex flex-col gap-4">
              <Field
                label="Address 1"
                value={draft.ipaddr1}
                onChangeText={(ipaddr1) => patch({ ipaddr1 })}
                error={errors[0]}
              />
              <Field
                label="Address 2"
                value={draft.ipaddr2}
                onChangeText={(ipaddr2) => patch({ ipaddr2 })}
                error={errors[1]}
              />
              <Field
                label="Address 3"
                value={draft.ipaddr3}
                onChangeText={(ipaddr3) => patch({ ipaddr3 })}
                error={errors[2]}
              />
              <p className="text-[13px] leading-relaxed" style={{ color: c.sub }}>
                Use addresses that are always online, such as public DNS servers.
              </p>
            </Card>
            <Button title="Save changes" onPress={save} loading={busy} disabled={!dirty || !valid} />
          </>
        ) : null}
      </LoadGate>
    </Screen>
  );
}

/* ---------- LAN & DHCP ---------- */

function validateLan(d: DhcpInfo) {
  const gwip = isIPv4(d.gwip) ? null : 'Enter a valid IP address.';
  const netmask = isNetmask(d.netmask) ? null : 'Enter a valid subnet mask.';
  let start = isIPv4(d.ippoolstart) ? null : 'Enter a valid IP address.';
  let end = isIPv4(d.ippoolend) ? null : 'Enter a valid IP address.';
  if (!gwip && !netmask) {
    if (!start && !sameSubnet(d.ippoolstart, d.gwip, d.netmask)) {
      start = 'Must be in the same network as the router address.';
    }
    if (!end && !sameSubnet(d.ippoolend, d.gwip, d.netmask)) {
      end = 'Must be in the same network as the router address.';
    }
  }
  if (!start && !end && compareIp(d.ippoolstart, d.ippoolend) > 0) {
    end = 'Must not be lower than the first address.';
  }
  const lease = /^[1-9]\d{0,3}$/.test(d.leasetime.trim()) ? null : 'Enter a number of hours.';
  return { gwip, netmask, start, end, lease };
}

export function LanView({ onBack }: { onBack: () => void }) {
  const auth = useAuth();
  const { data, error, loading, refreshing, refresh } = useRouterData(api.dhcp);
  const { draft, dirty, patch, commit } = useDraft(data);
  const { busy, run } = useAction();

  const errors = draft ? validateLan(draft) : null;
  const valid = errors !== null && Object.values(errors).every((e) => e === null);
  const addressChanged = draft !== null && data !== null && draft.gwip.trim() !== data.gwip;

  function save() {
    if (!draft) return;
    const cleaned: DhcpInfo = {
      ...draft,
      gwip: draft.gwip.trim(),
      netmask: draft.netmask.trim(),
      ippoolstart: draft.ippoolstart.trim(),
      ippoolend: draft.ippoolend.trim(),
      leasetime: draft.leasetime.trim(),
    };
    confirm({
      title: 'Apply LAN changes?',
      message: addressChanged
        ? `The router will move to ${cleaned.gwip} and restart its network. Every device will be disconnected for about a minute.`
        : 'The router will restart its network. Every device will be disconnected for about a minute.',
      confirmLabel: 'Apply',
      destructive: true,
      onConfirm: () =>
        run(async () => {
          await api.setDhcp(cleaned);
          commit(cleaned);
          if (addressChanged) {
            await replaceHost(cleaned.gwip);
            auth.setHost(cleaned.gwip);
          }
        }, 'LAN settings saved. The network is restarting.'),
    });
  }

  return (
    <Screen title="LAN & DHCP" onBack={onBack} refreshing={refreshing} onRefresh={refresh}>
      <LoadGate loading={loading} error={error} hasData={draft !== null} onRetry={refresh}>
        {draft && errors ? (
          <>
            <Card className="flex flex-col gap-4">
              <Field
                label="Router address"
                value={draft.gwip}
                onChangeText={(gwip) => patch({ gwip })}
                error={errors.gwip}
              />
              <Field
                label="Subnet mask"
                value={draft.netmask}
                onChangeText={(netmask) => patch({ netmask })}
                error={errors.netmask}
              />
            </Card>

            <Card className="flex flex-col gap-4">
              <ToggleRow
                title="DHCP server"
                detail="Hands out IP addresses to devices that join. Turn off only if every device has a manual address."
                value={draft.dhcpserver}
                onValueChange={(dhcpserver) => patch({ dhcpserver })}
              />
              <Field
                label="First address"
                value={draft.ippoolstart}
                onChangeText={(ippoolstart) => patch({ ippoolstart })}
                error={errors.start}
              />
              <Field
                label="Last address"
                value={draft.ippoolend}
                onChangeText={(ippoolend) => patch({ ippoolend })}
                error={errors.end}
              />
              <Field
                label="Lease time (hours)"
                value={draft.leasetime}
                onChangeText={(leasetime) => patch({ leasetime })}
                error={errors.lease}
              />
            </Card>

            {dirty ? (
              <Notice tone="warn">
                Saving restarts the router&apos;s network and disconnects every device for about a
                minute.
              </Notice>
            ) : null}
            <Button title="Save changes" onPress={save} loading={busy} disabled={!dirty || !valid} />
          </>
        ) : null}
      </LoadGate>
    </Screen>
  );
}
