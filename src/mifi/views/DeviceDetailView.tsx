import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useToast } from '@mifi/components/toast';
import { Button, Card, Field, Notice, Row, Screen, ToggleRow } from '@mifi/components/ui';
import { confirm } from '@mifi/hooks/useAction';
import {
  forgetDevice,
  type KnownDevice,
  loadRegistry,
  normalizeMac,
  updateDevice,
} from '@mifi/lib/devices';
import { formatDateTime, formatRelative } from '@mifi/lib/format';
import { useColors } from '@mifi/theme';

export function DeviceDetailView({
  mac: rawMac,
  online,
  onBack,
}: {
  mac: string;
  online: boolean;
  onBack: () => void;
}) {
  const c = useColors();
  const toast = useToast();
  const mac = normalizeMac(rawMac);

  const [device, setDevice] = useState<KnownDevice | null>(null);
  const [missing, setMissing] = useState(false);
  const [nickname, setNickname] = useState('');

  useEffect(() => {
    let cancelled = false;
    loadRegistry().then((registry) => {
      if (cancelled) return;
      const found = registry[mac] ?? null;
      setDevice(found);
      setMissing(found === null);
      setNickname(found?.nickname ?? '');
    });
    return () => {
      cancelled = true;
    };
  }, [mac]);

  if (missing) {
    return (
      <Screen title="Device" onBack={onBack}>
        <Notice tone="warn">This device is no longer in the list.</Notice>
      </Screen>
    );
  }
  if (!device) return <Screen title="Device" onBack={onBack}>{null}</Screen>;

  const nameChanged = nickname.trim() !== (device.nickname ?? '');

  async function saveName() {
    const registry = await updateDevice(mac, { nickname: nickname.trim() || undefined });
    setDevice(registry[mac] ?? null);
    toast.success(nickname.trim() ? 'Name saved' : 'Name cleared');
  }

  async function setTrusted(trusted: boolean) {
    const registry = await updateDevice(mac, { trusted });
    setDevice(registry[mac] ?? null);
  }

  function forget() {
    confirm({
      title: 'Forget this device?',
      message: online
        ? 'Its name and history will be removed. Because it is connected right now, it will show up again as a new device.'
        : 'Its name and history will be removed. If it connects again it will be reported as a new device.',
      confirmLabel: 'Forget',
      destructive: true,
      onConfirm: async () => {
        await forgetDevice(mac);
        onBack();
      },
    });
  }

  async function copy(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  }

  const now = Date.now();

  return (
    <Screen title={device.nickname || device.name || 'Device'} onBack={onBack}>
      {!device.trusted ? (
        <Notice tone="warn">
          This device connected for the first time recently. If you recognise it, mark it as trusted.
          If you do not, change the Wi-Fi password to remove it.
        </Notice>
      ) : null}

      <Card className="flex flex-col gap-4">
        <Field
          label="Name"
          value={nickname}
          onChangeText={setNickname}
          placeholder={device.name || 'Give this device a name'}
          maxLength={40}
          hint={device.name ? `Reports itself as “${device.name}”.` : 'This device does not report a name.'}
        />
        {nameChanged ? <Button title="Save name" onPress={saveName} /> : null}
        <ToggleRow
          title="Trusted"
          detail="Trusted devices are not flagged as new."
          value={device.trusted}
          onValueChange={setTrusted}
        />
      </Card>

      <Card className="py-1">
        <Row
          label="Status"
          value={online ? 'Connected now' : `Last seen ${formatRelative(device.lastSeen, now)}`}
        />
        <Row
          label="IP address"
          value={device.lastIp}
          mono
          onCopy={() => void copy('IP address', device.lastIp)}
        />
        <Row
          label="MAC address"
          value={device.mac.toUpperCase()}
          mono
          onCopy={() => void copy('MAC address', device.mac.toUpperCase())}
        />
        <Row
          label="Connection"
          value={device.type === 'WIFI' ? 'Wi-Fi' : device.type || null}
        />
        <Row label="First seen" value={formatDateTime(device.firstSeen)} last />
      </Card>

      <p className="text-[13px] leading-relaxed" style={{ color: c.faint }}>
        Many phones use a different, random MAC address for each network or after a reset, so one
        phone can appear here more than once. The router has no way to block a single device.
      </p>

      <Button
        title="Forget this device"
        variant="danger"
        icon={<Trash2 className="h-4.5 w-4.5" />}
        onPress={forget}
      />
    </Screen>
  );
}
