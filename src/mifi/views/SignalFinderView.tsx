import { RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { type ChartPoint, LineChart } from '@mifi/components/LineChart';
import { Button, Card, LoadGate, Screen, SignalBars } from '@mifi/components/ui';
import { useRouterData } from '@mifi/hooks/useRouterData';
import { api } from '@mifi/lib/api';
import { formatClock, signalQuality } from '@mifi/lib/format';
import { signalColor, useColors } from '@mifi/theme';

const POLL_MS = 2500;
const WINDOW_MS = 3 * 60 * 1000;
const MAX_READINGS = 120;

export function SignalFinderView({ onBack }: { onBack: () => void }) {
  const c = useColors();
  const { data, error, loading, refresh } = useRouterData(api.allStatus, { intervalMs: POLL_MS });
  const [readings, setReadings] = useState<ChartPoint[]>([]);

  useEffect(() => {
    if (!data) return;
    const quality = signalQuality(data.signalStrength);
    if (!quality.known) return;
    setReadings((current) =>
      [...current, { t: Date.now(), v: data.signalStrength }].slice(-MAX_READINGS)
    );
  }, [data]);

  const quality = signalQuality(data?.signalStrength);
  const stats = useMemo(() => {
    if (readings.length === 0) return null;
    let best = -Infinity;
    let worst = Infinity;
    let sum = 0;
    for (const r of readings) {
      if (r.v > best) best = r.v;
      if (r.v < worst) worst = r.v;
      sum += r.v;
    }
    return { best, worst, mean: sum / readings.length };
  }, [readings]);

  const latest = readings[readings.length - 1];
  const end = latest?.t ?? 0;
  const domain = useMemo<[number, number]>(() => [end - WINDOW_MS, end], [end]);
  const atBest =
    stats !== null && latest !== undefined && readings.length >= 3 && latest.v >= stats.best;

  return (
    <Screen title="Signal finder" onBack={onBack}>
      <LoadGate loading={loading} error={error} hasData={data !== null} onRetry={refresh}>
        <Card className="flex flex-col items-center gap-3 py-6">
          <SignalBars level={quality.level} known={quality.known} size={72} />
          <div className="text-center">
            <div
              className="tabular-nums text-[56px] font-bold leading-none tracking-tight"
              style={{ color: c.text }}
            >
              {quality.known ? data?.signalStrength : '—'}
            </div>
            <div className="mt-1 text-[15px]" style={{ color: c.sub }}>
              dBm · {quality.label}
            </div>
          </div>
          {atBest ? (
            <div className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: signalColor(c, 4) }}
              />
              <span className="text-sm font-semibold" style={{ color: c.text }}>
                Best spot so far
              </span>
            </div>
          ) : null}
        </Card>

        {stats ? (
          <div className="grid grid-cols-3 gap-3">
            <Figure label="Best" value={`${stats.best}`} />
            <Figure label="Average" value={`${Math.round(stats.mean)}`} />
            <Figure label="Worst" value={`${stats.worst}`} />
          </div>
        ) : null}

        {readings.length >= 2 ? (
          <Card className="flex flex-col gap-2">
            <div className="text-sm font-semibold" style={{ color: c.sub }}>
              Last 3 minutes
            </div>
            <LineChart
              points={readings}
              domain={domain}
              height={144}
              maxGapMs={15000}
              formatValue={(v) => String(Math.round(v))}
              formatTime={formatClock}
              accessibilityLabel={`Signal over the last three minutes. Now ${latest?.v} dBm.`}
            />
          </Card>
        ) : null}

        <p className="text-sm leading-relaxed" style={{ color: c.sub }}>
          Move the router around slowly and watch the number. Closer to zero is stronger: −85 is
          excellent, −105 is fair, below −115 is very weak. Near a window and higher up usually
          helps. Wait a few seconds in each spot, because the router reports a new reading only
          every few seconds.
        </p>

        <Button
          title="Start again"
          variant="secondary"
          icon={<RefreshCw className="h-4 w-4" />}
          onPress={() => setReadings([])}
          disabled={readings.length === 0}
        />
      </LoadGate>
    </Screen>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <Card className="flex flex-col items-center gap-0.5 py-3">
      <div className="tabular-nums text-[22px] font-bold" style={{ color: c.text }}>
        {value}
      </div>
      <div className="text-xs" style={{ color: c.sub }}>
        {label}
      </div>
    </Card>
  );
}
