// The ledger kept in the server's memory (MVP, design notes 1.17): append-only, lost on restart.
// PostgreSQL implements the same LedgerStore with accounts (M15).
import {
  invalidEntryReason,
  sumBalance,
  type AccountId,
  type LedgerEntry,
  type LedgerStore,
} from '@taxibe/shared';

export function createMemoryLedger(now: () => number = Date.now): LedgerStore {
  const all: LedgerEntry[] = [];
  const byAccount = new Map<AccountId, LedgerEntry[]>();

  return {
    async append(input) {
      const reason = invalidEntryReason(input);
      if (reason) throw new Error(`Ledger entry refused: ${reason}`);
      // Frozen: entries are never edited, only corrected by new ones
      const entry: LedgerEntry = Object.freeze({ ...input, seq: all.length + 1, at: now() });
      all.push(entry);
      let list = byAccount.get(entry.account);
      if (!list) byAccount.set(entry.account, (list = []));
      list.push(entry);
      return entry;
    },
    async entries(account) {
      return [...(byAccount.get(account) ?? [])];
    },
    async balance(account) {
      return sumBalance(byAccount.get(account) ?? []);
    },
  };
}
