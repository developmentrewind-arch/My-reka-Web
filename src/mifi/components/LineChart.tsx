import { useEffect, useMemo, useRef, useState } from 'react';

import { type ChartPoint, linePath, nearestIndex, project, scaleFor } from '@mifi/lib/chart';
import { useColors } from '@mifi/theme';

export type { ChartPoint } from '@mifi/lib/chart';

interface LineChartProps {
  points: ChartPoint[];
  domain: [number, number];
  yRange?: [number, number];
  height?: number;
  formatValue: (value: number) => string;
  formatTime: (time: number) => string;
  maxGapMs?: number;
  onInspect?: (point: ChartPoint | null) => void;
  accessibilityLabel?: string;
}

export const CHART_GUTTER = 40;
export const CHART_X_LABELS = 20;
export const CHART_TOP = 8;
export const CHART_RIGHT = 10;

export function LineChart({
  points,
  domain,
  yRange,
  height = 156,
  formatValue,
  formatTime,
  maxGapMs = 5 * 60 * 1000,
  onInspect,
  accessibilityLabel,
}: LineChartProps) {
  const c = useColors();
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setWidth(entry.contentRect.width);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const plotWidth = Math.max(0, width - CHART_GUTTER - CHART_RIGHT);
  const plotHeight = height - CHART_TOP - CHART_X_LABELS;

  const visible = useMemo(
    () => points.filter((p) => p.t >= domain[0] && p.t <= domain[1]),
    [points, domain]
  );
  const scale = useMemo(() => scaleFor(visible, yRange), [visible, yRange]);
  const projection = useMemo(
    () =>
      project({ left: CHART_GUTTER, top: CHART_TOP, width: plotWidth, height: plotHeight }, domain, scale),
    [plotWidth, plotHeight, domain, scale]
  );
  const { path, loneDots } = useMemo(
    () => linePath(visible, projection, maxGapMs),
    [visible, projection, maxGapMs]
  );

  function inspectClientX(clientX: number) {
    if (!containerRef.current || plotWidth <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const index = nearestIndex(visible, projection, clientX - rect.left);
    if (index < 0) return;
    setActive(index);
    onInspect?.(visible[index]);
  }

  function release() {
    setActive(null);
    onInspect?.(null);
  }

  const last = visible[visible.length - 1];
  const focus = active !== null ? visible[active] : undefined;
  const marker = focus ?? last;
  const xLabels = [domain[0], (domain[0] + domain[1]) / 2, domain[1]];
  const { x, y } = projection;

  return (
    <div
      ref={containerRef}
      className="relative w-full select-none touch-none"
      style={{ height }}
      role="img"
      aria-label={accessibilityLabel}
      onPointerDown={(e) => inspectClientX(e.clientX)}
      onPointerMove={(e) => inspectClientX(e.clientX)}
      onPointerLeave={release}
      onPointerUp={release}
    >
      {width > 0 ? (
        <svg width={width} height={height} className="block overflow-visible">
          {scale.ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={CHART_GUTTER}
                x2={width - CHART_RIGHT}
                y1={y(tick)}
                y2={y(tick)}
                stroke={c.border}
                strokeWidth={1}
              />
              <text
                x={CHART_GUTTER - 6}
                y={y(tick) + 3.5}
                textAnchor="end"
                fill={c.faint}
                fontSize={10}
              >
                {formatValue(tick)}
              </text>
            </g>
          ))}
          {xLabels.map((time, i) => (
            <text
              key={i}
              x={i === 0 ? CHART_GUTTER : i === 1 ? CHART_GUTTER + plotWidth / 2 : width - CHART_RIGHT}
              y={height - 4}
              textAnchor={i === 0 ? 'start' : i === 1 ? 'middle' : 'end'}
              fill={c.faint}
              fontSize={10}
            >
              {formatTime(time)}
            </text>
          ))}
          {focus ? (
            <line
              x1={x(focus.t)}
              x2={x(focus.t)}
              y1={CHART_TOP}
              y2={CHART_TOP + plotHeight}
              stroke={c.faint}
              strokeWidth={1}
              strokeDasharray="3 3"
            />
          ) : null}
          {path ? (
            <path
              d={path}
              stroke={c.chart}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
          ) : null}
          {loneDots.map((p) => (
            <circle key={p.t} cx={x(p.t)} cy={y(p.v)} r={2.2} fill={c.chart} />
          ))}
          {marker ? (
            <circle
              cx={x(marker.t)}
              cy={y(marker.v)}
              r={4.5}
              fill={c.chart}
              stroke={c.card}
              strokeWidth={2}
            />
          ) : null}
        </svg>
      ) : null}
    </div>
  );
}
