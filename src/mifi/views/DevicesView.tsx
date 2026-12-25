import { ChevronRight, HelpCircle, Network, Wifi, WifiOff } from 'lucide-react';

import { ListCard, LoadGate, Notice, Screen, SectionLabel } from '@mifi/components/ui';
import { useRouterData } from '@mifi/hooks/useRouterData';
import { api } from '@mifi/lib/api';
import { displayName, type KnownDevice, normalizeMac } from '@mifi/lib/devices';
import { formatRelative } from '@mifi/lib/format';
import { noteConnected } from '@mifi/lib/monitor';
import { useColors } from '@mifi/theme';

async function loadDevices() {
  const connected = await api.devices();
  const { registry } = await noteConnected(connected);
  const onlineMacs = new Set(connected.map((d) => normalizeMac(d.devmac)));
  const online = connected
    .map((d) => registry[normalizeMac(d.devmac)])
    .filter((d): d is KnownDevice => d !== undefined);
  const offline = Object.values(registry)
    .filter((d) => !onlineMacs.has(d.mac))
    .sort((a, b) => b.lastSeen - a.lastSeen);
  return { online, offline, at: Date.now() };
}

function DeviceRow({
  device,
  online,
  last,
  now,
  onSelect,
}: {
  device: KnownDevice;
  online: boolean;
  last: boolean;
  now: number;
  onSelect: () => void;
}) {
  const c = useColors();
  const wired = device.type !== '' && device.type.toUpperCase() !== 'WIFI';
  const isNew = !device.trusted;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-full cursor-pointer items-center gap-3 p-4 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
      style={{ borderBottom: last ? 'none' : `1px solid ${c.border}` }}
    >
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]"
        style={{
          backgroundColor: isNew ? c.warnSoft : online ? c.accentSoft : c.input,
          color: isNew ? c.warn : online ? c.accent : c.faint,
        }}
      >
        {isNew ? (
          <HelpCircle className="h-5 w-5" />
        ) : wired ? (
          <Network className="h-5 w-5" />
        ) : (
          <Wifi className="h-5 w-5" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-base font-semibold" style={{ color: c.text }}>
          {displayName(device)}
        </div>
        <div className="truncate text-[13px]" style={{ color: c.sub }}>
          {online
            ? `${device.lastIp} · ${device.mac.toUpperCase()}`
            : `Last seen ${formatRelative(device.lastSeen, now)}`}
        </div>
      </div>
      {isNew ? (
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
          style={{ backgroundColor: c.warnSoft, color: c.warn }}
        >
          NEW
        </span>
      ) : null}
      <ChevronRight className="h-4.5 w-4.5 shrink-0" style={{ color: c.faint }} />
    </button>
  );
}

export function DevicesView({
  onSelectDevice,
}: {
  onSelectDevice: (mac: string, online: boolean) => void;
}) {
  const c = useColors();
  const { data, error, loading, refreshing, refresh } = useRouterData(loadDevices, {
    intervalMs: 15000,
  });
  const online = data?.online ?? [];
  const offline = data?.offline ?? [];
  const now = data?.at ?? 0;
  const unrecognised = online.filter((d) => !d.trusted).length;

  return (
    <Screen
      title="Devices"
      subtitle={data ? `${online.length} connected` : undefined}
      refreshing={refreshing}
      onRefresh={refresh}
    >
      <LoadGate loading={loading} error={error} hasData={data !== null} onRetry={refresh}>
        {unrecognised > 0 ? (
          <Notice tone="warn">
            {unrecognised === 1
              ? '1 connected device is new. Click it to name it and mark it as trusted.'
              : `${unrecognised} connected devices are new. Click each one to name it and mark it as trusted.`}
          </Notice>
        ) : null}

        {online.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-10">
            <WifiOff className="h-10 w-10" style={{ color: c.faint }} />
            <p className="text-[15px]" style={{ color: c.sub }}>
              No devices are connected
            </p>
          </div>
        ) : (
          <ListCard>
            {online.map((device, i) => (
              <DeviceRow
                key={device.mac}
                device={device}
                online
                last={i === online.length - 1}
                now={now}
                onSelect={() => onSelectDevice(device.mac, true)}
              />
            ))}
          </ListCard>
        )}

        {offline.length > 0 ? (
          <>
            <SectionLabel>Seen before</SectionLabel>
            <ListCard>
              {offline.map((device, i) => (
                <DeviceRow
                  key={device.mac}
                  device={device}
                  online={false}
                  last={i === offline.length - 1}
                  now={now}
                  onSelect={() => onSelectDevice(device.mac, false)}
                />
              ))}
            </ListCard>
          </>
        ) : null}
      </LoadGate>
    </Screen>
  );
}
