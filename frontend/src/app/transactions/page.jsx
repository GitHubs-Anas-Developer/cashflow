import { AppShell } from '@/components/AppShell';
import { TransactionModuleView } from '@/components/TransactionModuleView';

export default function TransactionsPage() {
  return (
    <AppShell>
      <TransactionModuleView
        moduleFilter="all"
        title="All Transactions"
        subtitle="Complete multi-currency ledger across all accounts and modules"
        defaultType="expense"
      />
    </AppShell>
  );
}
