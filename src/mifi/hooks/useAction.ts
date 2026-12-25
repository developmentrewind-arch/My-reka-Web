import { useCallback, useState } from 'react';

import { requestConfirm, useToast } from '@mifi/components/toast';
import { errorMessage } from '@mifi/lib/format';

export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (work: () => Promise<void>, successMessage?: string): Promise<boolean> => {
      setBusy(true);
      try {
        await work();
        if (successMessage) toast.success(successMessage);
        return true;
      } catch (err) {
        toast.error(errorMessage(err));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [toast]
  );

  return { busy, run };
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}

export function confirm(options: ConfirmOptions) {
  requestConfirm(options);
}
