import { ArrowLeft, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button, Card, Field, Notice, ToggleRow } from '@mifi/components/ui';
import { useAuth } from '@mifi/context/auth';
import { normalizeHost, RouterError } from '@mifi/lib/client';
import { useColors } from '@mifi/theme';

export function LoginView({
  initialHost,
  onBack,
}: {
  initialHost?: string;
  onBack?: () => void;
}) {
  const c = useColors();
  const auth = useAuth();

  const [host, setHost] = useState(initialHost || auth.host);
  useEffect(() => {
    if (initialHost) setHost(initialHost);
  }, [initialHost]);
  const [username, setUsername] = useState(auth.username || 'admin');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(auth.remember);
  const [showAddress, setShowAddress] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = username.trim().length > 0 && password.length > 0;

  async function submit() {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(null);
    try {
      await auth.signIn(
        { host: normalizeHost(host), username: username.trim(), password },
        remember
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
      if (err instanceof RouterError && err.kind === 'network') setShowAddress(true);
      setBusy(false);
    }
  }

  return (
    <div
      className="relative flex min-h-full flex-col items-center justify-center px-5 py-8"
      style={{ backgroundColor: c.bg }}
    >
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="absolute left-4 top-4 flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-opacity hover:opacity-80"
          style={{ backgroundColor: c.card, color: c.text, border: `1px solid ${c.border}` }}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Browser</span>
        </button>
      ) : null}
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div
            className="flex h-[72px] w-[72px] items-center justify-center rounded-[22px] shadow-sm"
            style={{ backgroundColor: c.accent }}
          >
            <div className="flex h-[30px] items-end gap-1">
              {[0.4, 0.6, 0.8, 1].map((h) => (
                <div
                  key={h}
                  style={{
                    width: 6,
                    height: 30 * h,
                    borderRadius: 2,
                    backgroundColor: c.onAccent,
                  }}
                />
              ))}
            </div>
          </div>
          <div>
            <h1 className="text-[26px] font-bold tracking-tight" style={{ color: c.text }}>
              MiFi Manager
            </h1>
            <p className="text-[15px]" style={{ color: c.sub }}>
              M6 Auto-APN &amp; Modem Diagnostic Studio
            </p>
          </div>
        </div>

        {auth.notice && !error ? <Notice tone="warn">{auth.notice}</Notice> : null}
        {error ? <Notice tone="danger">{error}</Notice> : null}

        <Card className="flex flex-col gap-4">
          <Field
            label="Username"
            value={username}
            onChangeText={setUsername}
            disabled={busy}
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secret
            disabled={busy}
            onSubmit={submit}
          />
          <ToggleRow
            title="Remember me"
            detail="Stay signed in in this browser until the router rejects the password."
            value={remember}
            onValueChange={setRemember}
            disabled={busy}
          />
          {showAddress ? (
            <Field
              label="Router address"
              value={host}
              onChangeText={setHost}
              placeholder="192.168.100.1"
              disabled={busy}
            />
          ) : null}
          <Button
            title="Sign in"
            onPress={submit}
            loading={busy}
            disabled={!canSubmit}
          />
        </Card>

        <div className="flex flex-col items-center gap-2.5 text-center">
          {!showAddress ? (
            <button
              type="button"
              onClick={() => setShowAddress(true)}
              className="cursor-pointer text-sm font-semibold hover:underline"
              style={{ color: c.accent }}
            >
              Router address: {normalizeHost(host)}
            </button>
          ) : null}
          <div className="flex items-center gap-1.5 text-[13px]" style={{ color: c.faint }}>
            <Wifi className="h-3.5 w-3.5" />
            <span>Connect to the hotspot&apos;s Wi-Fi before signing in</span>
          </div>
        </div>
      </div>
    </div>
  );
}
