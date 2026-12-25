import { useCallback, useEffect, useMemo, useState } from 'react';

import { type ChartPoint, LineChart } from '@mifi/components/LineChart';
import { Button, Card, Chips, Notice, Screen } from '@mifi/components/ui';
import { confirm } from '@mifi/hooks/useAction';
import { downsample } from '@mifi/lib/chart';
import { formatClock, formatDateTime } from '@mifi/lib/format';
import {
  batteryTrend,
  clearHistory,
  formatHoursLeft,
  loadHistory,
  type Sample,
} from '@mifi/lib/history';
import { useColors } from '@mifi/theme';

const RANGES = [
  { value: '1', label: '1 hour' },
  { value: '6', label: '6 hours' },
  { value: '24', label: '24 hours' },
] as const;

const MAX_DRAWN_POINTS = 90;

type Metric = 'signal' | 'battery' | 'temp' | 'devices';

const METRICS: {
  key: Metric;
  title: string;
  unit: string;
  yRange?: [number, number];
  extremes: [string, string];
  note?: string;
}[] = [
  {
    key: 'signal',
    title: 'Signal',
    unit: ' dBm',
    extremes: ['Weakest', 'Strongest'],
    note: 'Closer to zero is stronger.',
  },
  { key: 'battery', title: 'Battery', unit: '%', yRange: [0, 100], extremes: ['Lowest', 'Highest'] },
  { key: 'temp', title: 'Temperature', unit: '°C', extremes: ['Coolest', 'Hottest'] },
  { key: 'devices', title: 'Connected devices', unit: '', extremes: ['Fewest', 'Most'] },
];

function series(samples: Sample[], metric: Metric): ChartPoint[] {
  const points: ChartPoint[] = [];
  for (const s of samples) {
    const v = s[metric];
    if (v !== null) points.push({ t: s.t, v });
  }
  return points;
}

function MetricCard({
  metric,
  samples,
  domain,
}: {
  metric: (typeof METRICS)[number];
  samples: Sample[];
  domain: [number, number];
}) {
  const c = useColors();
  const [inspected, setInspected] = useState<ChartPoint | null>(null);
  const points = useMemo(
    () => series(samples, metric.key).filter((p) => p.t >= domain[0] && p.t <= domain[1]),
    [samples, metric.key, domain]
  );
  const bucketMs = (domain[1] - domain[0]) / MAX_DRAWN_POINTS;
  const drawn = useMemo(() => downsample(points, domain, MAX_DRAWN_POINTS), [points, domain]);
  const maxGapMs = Math.max(5 * 60 * 1000, bucketMs * 2.5);
  const format = (v: number) => `${Math.round(v)}${metric.unit}`;
  const axisFormat = (v: number) => String(Math.round(v));

  const latest = points[points.length - 1];
  const shown = inspected ?? latest;
  const stats = useMemo(() => {
    if (points.length === 0) return null;
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    for (const p of points) {
      if (p.v < min) min = p.v;
      if (p.v > max) max = p.v;
      sum += p.v;
    }
    return { min, max, mean: sum / points.length };
  }, [points]);

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-sm font-semibold" style={{ color: c.sub }}>
            {metric.title}
          </div>
          {metric.note ? (
            <div className="text-xs" style={{ color: c.faint }}>
              {metric.note}
            </div>
          ) : null}
        </div>
        <div className="text-right">
          <div className="tabular-nums text-2xl font-bold tracking-tight" style={{ color: c.text }}>
            {shown ? format(shown.v) : '—'}
          </div>
          <div className="text-xs" style={{ color: c.faint }}>
            {inspected
              ? formatDateTime(inspected.t)
              : latest
                ? `Latest, ${formatClock(latest.t)}`
                : 'No readings'}
          </div>
        </div>
      </div>

      {points.length >= 2 && stats ? (
        <>
          <LineChart
            points={drawn}
            domain={domain}
            maxGapMs={maxGapMs}
            yRange={metric.yRange}
            formatValue={axisFormat}
            formatTime={formatClock}
            onInspect={setInspected}
            accessibilityLabel={`${metric.title} chart. Latest ${format(latest.v)}.`}
          />
          <div className="grid grid-cols-3 text-center">
            <Summary label={metric.extremes[0]} value={format(stats.min)} />
            <Summary label="Average" value={format(stats.mean)} />
            <Summary label={metric.extremes[1]} value={format(stats.max)} />
          </div>
        </>
      ) : (
        <p className="py-5 text-center text-[13px]" style={{ color: c.faint }}>
          Not enough readings in this period yet.
        </p>
      )}
    </Card>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <div>
      <div className="tabular-nums text-[15px] font-semibold" style={{ color: c.text }}>
        {value}
      </div>
      <div className="text-xs" style={{ color: c.faint }}>
        {label}
      </div>
    </div>
  );
}

export function HistoryView({ onBack }: { onBack: () => void }) {
  const c = useColors();
  const [samples, setSamples] = useState<Sample[]>([]);
  const [range, setRange] = useState<(typeof RANGES)[number]['value']>('6');
  const [now, setNow] = useState(() => Date.now());

  const reload = useCallback(async () => {
    setSamples([...(await loadHistory())]);
    setNow(Date.now());
  }, []);

  useEffect(() => {
    void reload();
    const id = setInterval(() => void reload(), 30000);
    return () => clearInterval(id);
  }, [reload]);

  const domain = useMemo<[number, number]>(
    () => [now - Number(range) * 3_600_000, now],
    [now, range]
  );
  const trend = batteryTrend(samples, now);

  function clear() {
    confirm({
      title: 'Clear history?',
      message: 'All recorded readings in this browser will be deleted. The router is not affected.',
      confirmLabel: 'Clear',
      destructive: true,
      onConfirm: async () => {
        await clearHistory();
        await reload();
      },
    });
  }

  return (
    <Screen title="History" onBack={onBack}>
      <Chips options={RANGES} value={range} onChange={setRange} />

      {trend?.state === 'draining' ? (
        <Notice>
          {`At the current rate (${trend.percentPerHour.toFixed(1)}% an hour) the battery will last about ${formatHoursLeft(trend.hoursLeft)}.`}
        </Notice>
      ) : trend?.state === 'charging' ? (
        <Notice>The battery is charging.</Notice>
      ) : null}

      {samples.length === 0 ? (
        <Card className="flex flex-col gap-2">
          <div className="text-base font-semibold" style={{ color: c.text }}>
            No history yet
          </div>
          <p className="text-sm leading-relaxed" style={{ color: c.sub }}>
            A reading is saved about once a minute while the app is open.
          </p>
        </Card>
      ) : (
        METRICS.map((metric) => (
          <MetricCard key={metric.key} metric={metric} samples={samples} domain={domain} />
        ))
      )}

      {samples.length > 0 ? (
        <>
          <p className="text-center text-[13px] leading-relaxed" style={{ color: c.faint }}>
            Hover or drag across a chart to inspect any point. Gaps mean no reading was taken during
            that span.
          </p>
          <Button title="Clear history" variant="secondary" onPress={clear} />
        </>
      ) : null}
    </Screen>
  );
}
