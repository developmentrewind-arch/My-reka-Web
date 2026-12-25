import React from 'react';
import { Mode, RuleEntry } from '../types';
import { Sheet, SheetItem, SheetNote } from './Sheet';

interface RulesSheetProps {
  open: boolean;
  entries: RuleEntry[];
  onClose: () => void;
  onEditEntry: (entry: RuleEntry) => void;
  onAddRule: () => void;
  onClearLearned?: () => void;
}

function modeLabel(m: Mode): string {
  switch (m) {
    case 'AUTO':
      return 'Otomatis';
    case 'PROXY':
      return 'Proxy';
    case 'DIRECT':
      return 'Langsung';
  }
}

export const RulesSheet: React.FC<RulesSheetProps> = ({
  open,
  entries,
  onClose,
  onEditEntry,
  onAddRule,
  onClearLearned,
}) => {
  const hasLearned = entries.some((e) => e.learned);
  return (
    <Sheet open={open} title="Aturan situs" onClose={onClose}>
      <SheetNote text="Otomatis: langsung dulu, proxy bila diblokir. Ketuk untuk mengubah. Aturan bertanda (dipelajari) dibuat ModeSL sendiri." />
      {entries.length === 0 ? (
        <SheetNote text="Belum ada aturan." />
      ) : (
        entries.map((e) => (
          <SheetItem
            key={e.host}
            title={e.host}
            value={modeLabel(e.mode)}
            sub={e.learned ? 'dipelajari otomatis' : undefined}
            onClick={() => onEditEntry(e)}
          />
        ))
      )}
      <SheetItem title="+ Tambah aturan" onClick={onAddRule} />
      {hasLearned && onClearLearned ? (
        <SheetItem
          title="Hapus semua aturan otomatis"
          destructive
          onClick={onClearLearned}
        />
      ) : null}
    </Sheet>
  );
};
