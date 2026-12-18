import { AppShell } from '@/components/AppShell';
import { TransactionModuleView } from '@/components/TransactionModuleView';

export default function ExpensesPage() {
  return (
    <AppShell>
      <TransactionModuleView
        moduleFilter="expense"
        title="Daily Expenses"
        subtitle="Manage everyday spending, payment methods, and recurring expenses"
        defaultType="expense"
      />
    </AppShell>
  );
}
