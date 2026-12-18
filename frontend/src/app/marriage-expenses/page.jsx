import { AppShell } from '@/components/AppShell';
import { TransactionModuleView } from '@/components/TransactionModuleView';

export default function MarriageExpensesPage() {
  return (
    <AppShell>
      <TransactionModuleView
        moduleFilter="marriage"
        title="Marriage Expenses"
        subtitle="Track venue, catering, jewellery, clothing, photography, and wedding budget"
        defaultType="expense"
        showMarriageBudget
      />
    </AppShell>
  );
}
