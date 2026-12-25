import { ShieldCheck } from 'lucide-react';

import { Button, Card, LoadGate, Pill, Screen } from '@mifi/components/ui';
import { useRouterData } from '@mifi/hooks/useRouterData';
import { api } from '@mifi/lib/api';
import { passwordIsOneOf } from '@mifi/lib/client';
import { DEFAULT_ADMIN_PASSWORDS, securityIssues } from '@mifi/lib/security';
import { useColors } from '@mifi/theme';

const CHECKS = [
  'Wi-Fi has a password',
  'Wi-Fi password is not a factory default',
  'Wi-Fi password is hard to guess',
  'Wi-Fi uses WPA2 security',
  'Admin password is not a factory default',
];

export function SecurityView({
  onBack,
  onNavigate,
}: {
  onBack: () => void;
  onNavigate: (route: string) => void;
}) {
  const c = useColors();
  const { data: wifi, error, loading, refreshing, refresh } = useRouterData(api.wifi);
  const issues = securityIssues({
    adminPasswordIsDefault: passwordIsOneOf(DEFAULT_ADMIN_PASSWORDS),
    wifi,
  });

  return (
    <Screen title="Security check" onBack={onBack} refreshing={refreshing} onRefresh={refresh}>
      <LoadGate loading={loading} error={error} hasData={wifi !== null} onRetry={refresh}>
        {issues.length === 0 ? (
          <Card className="flex flex-col items-center gap-3 py-6 text-center">
            <ShieldCheck className="h-12 w-12" style={{ color: c.success }} />
            <div className="text-xl font-bold" style={{ color: c.text }}>
              No issues found
            </div>
            <p className="text-sm leading-relaxed" style={{ color: c.sub }}>
              Your hotspot passed every check below.
            </p>
          </Card>
        ) : (
          <>
            <p className="text-[15px] leading-relaxed" style={{ color: c.sub }}>
              {issues.length === 1 ? '1 thing' : `${issues.length} things`} to fix so strangers
              cannot use or take over your hotspot.
            </p>
            {issues.map((issue) => (
              <Card key={issue.id} className="flex flex-col gap-3">
                <Pill
                  label={issue.severity === 'high' ? 'High risk' : 'Worth fixing'}
                  tone={issue.severity === 'high' ? 'danger' : 'warn'}
                />
                <div>
                  <div className="text-[17px] font-semibold" style={{ color: c.text }}>
                    {issue.title}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed" style={{ color: c.sub }}>
                    {issue.detail}
                  </p>
                </div>
                <Button
                  title={issue.action}
                  variant="secondary"
                  onPress={() => onNavigate(issue.route)}
                />
              </Card>
            ))}
          </>
        )}

        <Card className="flex flex-col gap-2.5">
          <div className="text-[13px] font-semibold" style={{ color: c.sub }}>
            What is checked
          </div>
          {CHECKS.map((check) => (
            <div key={check} className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: c.faint }} />
              <span className="text-sm" style={{ color: c.text }}>
                {check}
              </span>
            </div>
          ))}
        </Card>
      </LoadGate>
    </Screen>
  );
}
