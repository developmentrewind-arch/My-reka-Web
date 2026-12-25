import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  CloudOff,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { type CSSProperties, type ReactNode, useState } from 'react';

import { signalColor, useColors } from '@mifi/theme';

/* ---------- Layout ---------- */

interface ScreenProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  headerRight?: ReactNode;
}

export function Screen({
  children,
  title,
  subtitle,
  onBack,
  refreshing,
  onRefresh,
  headerRight,
}: ScreenProps) {
  const c = useColors();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-5 pb-24">
      {(title || onBack || onRefresh || headerRight) && (
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors hover:opacity-80"
                style={{ backgroundColor: c.card, borderColor: c.border, color: c.text }}
              >
                <ArrowLeft className="h-4.5 w-4.5" />
              </button>
            ) : null}
            {title ? (
              <div className="min-w-0">
                <h1
                  className="truncate text-[26px] font-bold leading-tight tracking-tight"
                  style={{ color: c.text }}
                >
                  {title}
                </h1>
                {subtitle ? (
                  <p className="truncate text-sm" style={{ color: c.sub }}>
                    {subtitle}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerRight}
            {onRefresh ? (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                aria-label="Refresh"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-colors hover:opacity-80 disabled:opacity-50"
                style={{ backgroundColor: c.card, borderColor: c.border, color: c.accent }}
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            ) : null}
          </div>
        </div>
      )}
      {children}
    </div>
  );
}

export function Card({
  children,
  className = '',
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const c = useColors();
  return (
    <div
      className={`rounded-[20px] border p-4 ${className}`}
      style={{
        backgroundColor: c.card,
        borderColor: c.border,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function ListCard({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <div
      className="overflow-hidden rounded-[20px] border"
      style={{ backgroundColor: c.card, borderColor: c.border }}
    >
      {children}
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <div
      className="-mb-2 ml-1 text-xs font-semibold uppercase tracking-[0.08em]"
      style={{ color: c.sub }}
    >
      {children}
    </div>
  );
}

export function Divider() {
  const c = useColors();
  return <div className="h-px w-full" style={{ backgroundColor: c.border }} />;
}

/* ---------- Rows ---------- */

interface RowProps {
  label: string;
  value?: string | null;
  onCopy?: () => void;
  last?: boolean;
  mono?: boolean;
}

export function Row({ label, value, onCopy, last, mono }: RowProps) {
  const c = useColors();
  const display = value && value.length > 0 ? value : '—';
  return (
    <div
      onClick={onCopy}
      role={onCopy ? 'button' : undefined}
      tabIndex={onCopy ? 0 : undefined}
      onKeyDown={
        onCopy
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') onCopy();
            }
          : undefined
      }
      title={onCopy ? 'Click to copy' : undefined}
      className={`flex items-center justify-between gap-4 py-3 ${
        onCopy ? 'cursor-pointer hover:opacity-80' : ''
      }`}
      style={{
        borderBottom: last ? 'none' : `1px solid ${c.border}`,
      }}
    >
      <span className="text-[15px]" style={{ color: c.sub }}>
        {label}
      </span>
      <span
        className={`truncate text-right text-[15px] font-medium ${mono ? 'font-mono text-[13.5px]' : ''}`}
        style={{ color: c.text }}
      >
        {display}
      </span>
    </div>
  );
}

interface NavRowProps {
  icon: ReactNode;
  title: string;
  detail?: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
  last?: boolean;
  chevron?: boolean;
  external?: boolean;
  badge?: string;
}

export function NavRow({
  icon,
  title,
  detail,
  onPress,
  tone = 'default',
  last,
  chevron = true,
  external,
  badge,
}: NavRowProps) {
  const c = useColors();
  const color = tone === 'danger' ? c.danger : c.text;
  return (
    <button
      type="button"
      onClick={onPress}
      className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
      style={{
        borderBottom: last ? 'none' : `1px solid ${c.border}`,
      }}
    >
      <div
        className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-[10px]"
        style={{
          backgroundColor: tone === 'danger' ? c.dangerSoft : c.accentSoft,
          color: tone === 'danger' ? c.danger : c.accent,
        }}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-[15.5px] font-medium" style={{ color }}>
            {title}
          </span>
          {badge ? (
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-bold"
              style={{ backgroundColor: c.accentSoft, color: c.accent }}
            >
              {badge}
            </span>
          ) : null}
        </div>
        {detail ? (
          <p className="truncate text-[13px]" style={{ color: c.sub }}>
            {detail}
          </p>
        ) : null}
      </div>
      {external ? (
        <ExternalLink className="h-4 w-4 shrink-0" style={{ color: c.faint }} />
      ) : chevron ? (
        <ChevronRight className="h-4.5 w-4.5 shrink-0" style={{ color: c.faint }} />
      ) : null}
    </button>
  );
}

interface ToggleRowProps {
  title: string;
  detail?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}

export function ToggleRow({ title, detail, value, onValueChange, disabled }: ToggleRowProps) {
  const c = useColors();
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-[15.5px] font-medium" style={{ color: c.text }}>
          {title}
        </div>
        {detail ? (
          <p className="mt-0.5 text-[13px] leading-[18px]" style={{ color: c.sub }}>
            {detail}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        disabled={disabled}
        onClick={() => onValueChange(!value)}
        className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        style={{ backgroundColor: value ? c.accent : c.border }}
      >
        <span
          className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
            value ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

/* ---------- Inputs ---------- */

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  error?: string | null;
  hint?: string;
  secret?: boolean;
  placeholder?: string;
  maxLength?: number;
  disabled?: boolean;
  multiline?: boolean;
  rows?: number;
  type?: string;
  onSubmit?: () => void;
}

export function Field({
  label,
  value,
  onChangeText,
  error,
  hint,
  secret,
  placeholder,
  maxLength,
  disabled,
  multiline,
  rows = 4,
  type = 'text',
  onSubmit,
}: FieldProps) {
  const c = useColors();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[13px] font-medium" style={{ color: c.sub }}>
        {label}
      </label>
      <div
        className="flex items-center overflow-hidden rounded-[14px] border-[1.5px] transition-colors"
        style={{
          backgroundColor: c.input,
          borderColor: error ? c.danger : focused ? c.accent : 'transparent',
        }}
      >
        {multiline ? (
          <textarea
            value={value}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder={placeholder}
            maxLength={maxLength}
            disabled={disabled}
            rows={rows}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            className="w-full resize-y bg-transparent px-3.5 py-2.5 text-[15px] outline-none"
            style={{ color: c.text }}
          />
        ) : (
          <input
            type={secret ? (hidden ? 'password' : 'text') : type}
            value={value}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder={placeholder}
            maxLength={maxLength}
            disabled={disabled}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && onSubmit) onSubmit();
            }}
            className="w-full bg-transparent px-3.5 py-2.5 text-[15px] outline-none"
            style={{ color: c.text }}
          />
        )}
        {secret ? (
          <button
            type="button"
            onClick={() => setHidden((h) => !h)}
            aria-label={hidden ? 'Show password' : 'Hide password'}
            className="cursor-pointer px-3 py-2.5 hover:opacity-80"
            style={{ color: c.sub }}
          >
            {hidden ? <Eye className="h-4.5 w-4.5" /> : <EyeOff className="h-4.5 w-4.5" />}
          </button>
        ) : null}
      </div>
      {error ? (
        <span className="text-[13px]" style={{ color: c.danger }}>
          {error}
        </span>
      ) : hint ? (
        <span className="text-[13px]" style={{ color: c.sub }}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

interface ChipsProps<T extends string> {
  label?: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}

export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: ChipsProps<T>) {
  const c = useColors();
  return (
    <div className={`flex flex-col gap-2 ${disabled ? 'opacity-50' : ''}`}>
      {label ? (
        <span className="text-[13px] font-medium" style={{ color: c.sub }}>
          {label}
        </span>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className="min-w-[44px] cursor-pointer rounded-full px-3.5 py-2 text-sm transition-colors disabled:cursor-not-allowed"
              style={{
                backgroundColor: selected ? c.accent : c.input,
                color: selected ? c.onAccent : c.text,
                fontWeight: selected ? 600 : 500,
              }}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Buttons ---------- */

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  className?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  icon,
  className = '',
}: ButtonProps) {
  const c = useColors();
  const inactive = disabled || loading;
  const bg = variant === 'primary' ? c.accent : variant === 'danger' ? c.dangerSoft : c.input;
  const fg = variant === 'primary' ? c.onAccent : variant === 'danger' ? c.danger : c.text;
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={inactive}
      className={`flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] px-4 text-[15px] font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
      style={{ backgroundColor: bg, color: fg }}
    >
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin" />
      ) : (
        <>
          {icon}
          <span>{title}</span>
        </>
      )}
    </button>
  );
}

/* ---------- Feedback ---------- */

interface NoticeProps {
  tone?: 'info' | 'warn' | 'danger';
  children: ReactNode;
  action?: { label: string; onPress: () => void };
}

export function Notice({ tone = 'info', children, action }: NoticeProps) {
  const c = useColors();
  const fg = tone === 'danger' ? c.danger : tone === 'warn' ? c.warn : c.accent;
  const bg = tone === 'danger' ? c.dangerSoft : tone === 'warn' ? c.warnSoft : c.accentSoft;
  const Icon = tone === 'danger' ? AlertCircle : tone === 'warn' ? AlertTriangle : Info;
  return (
    <div
      className="flex items-start gap-2.5 rounded-[14px] p-3.5"
      style={{ backgroundColor: bg }}
    >
      <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0" style={{ color: fg }} />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="whitespace-pre-line text-sm leading-5" style={{ color: c.text }}>
          {children}
        </div>
        {action ? (
          <button
            type="button"
            onClick={action.onPress}
            className="cursor-pointer text-sm font-semibold hover:underline"
            style={{ color: fg }}
          >
            {action.label}
          </button>
        ) : null}
      </div>
    </div>
  );
}

interface LoadGateProps {
  loading: boolean;
  error: string | null;
  hasData: boolean;
  onRetry: () => void;
  children: ReactNode;
}

export function LoadGate({ loading, error, hasData, onRetry, children }: LoadGateProps) {
  const c = useColors();
  if (!hasData) {
    if (loading) {
      return (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin" style={{ color: c.accent }} />
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <CloudOff className="h-10 w-10" style={{ color: c.faint }} />
        <p className="max-w-sm text-[15px] leading-relaxed" style={{ color: c.sub }}>
          {error ?? 'Nothing to show.'}
        </p>
        <div className="w-full max-w-xs">
          <Button
            title="Try again"
            variant="secondary"
            onPress={onRetry}
            icon={<RefreshCw className="h-4 w-4" />}
          />
        </div>
      </div>
    );
  }
  return (
    <>
      {error ? (
        <Notice tone="warn" action={{ label: 'Try again', onPress: onRetry }}>
          {error}
        </Notice>
      ) : null}
      {children}
    </>
  );
}

/* ---------- Data display ---------- */

export function SignalBars({
  level,
  size = 28,
  known = true,
}: {
  level: number;
  size?: number;
  known?: boolean;
}) {
  const c = useColors();
  const on = known ? signalColor(c, level) : c.faint;
  const width = Math.max(4, size * 0.17);
  return (
    <div
      className="flex items-end"
      style={{ gap: Math.max(2, size * 0.09), height: size }}
      aria-label={`Signal strength ${level} of 4 bars`}
    >
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          style={{
            width,
            height: size * (0.34 + 0.22 * i),
            borderRadius: width * 0.35,
            backgroundColor: i < level ? on : c.border,
          }}
        />
      ))}
    </div>
  );
}

interface StatProps {
  icon: ReactNode;
  label: string;
  value: string;
  tone?: 'default' | 'warn' | 'danger';
  detail?: string;
}

export function Stat({ icon, label, value, tone = 'default', detail }: StatProps) {
  const c = useColors();
  const valueColor = tone === 'danger' ? c.danger : tone === 'warn' ? c.warn : c.text;
  return (
    <div
      className="flex flex-1 flex-col gap-1.5 rounded-[20px] border p-4"
      style={{ backgroundColor: c.card, borderColor: c.border }}
    >
      <div style={{ color: c.accent }}>{icon}</div>
      <div
        className="tabular-nums text-2xl font-bold tracking-tight"
        style={{ color: valueColor }}
      >
        {value}
      </div>
      <div className="text-[13px]" style={{ color: c.sub }}>
        {label}
      </div>
      {detail ? (
        <div className="text-xs" style={{ color: c.faint }}>
          {detail}
        </div>
      ) : null}
    </div>
  );
}

export function Pill({
  label,
  tone,
}: {
  label: string;
  tone: 'success' | 'warn' | 'danger' | 'neutral';
}) {
  const c = useColors();
  const fg =
    tone === 'success' ? c.success : tone === 'warn' ? c.warn : tone === 'danger' ? c.danger : c.sub;
  const bg =
    tone === 'success'
      ? c.successSoft
      : tone === 'warn'
        ? c.warnSoft
        : tone === 'danger'
          ? c.dangerSoft
          : c.input;
  return (
    <span
      className="inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold"
      style={{ backgroundColor: bg, color: fg }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: fg }} />
      {label}
    </span>
  );
}
