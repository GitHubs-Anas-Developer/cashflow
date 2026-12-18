import { AppShell } from '@/components/AppShell';
import { TransactionModuleView } from '@/components/TransactionModuleView';

export default function OtherExpensesPage() {
  return (
    <AppShell>
      <TransactionModuleView
        moduleFilter="other"
        title="Other & Business Expenses"
        subtitle="Manage custom categories, subcategories, and miscellaneous expenses"
        defaultType="expense"
      />
    </AppShell>
  );
}
