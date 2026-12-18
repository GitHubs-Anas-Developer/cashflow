import { AppShell } from '@/components/AppShell';
import { TransactionModuleView } from '@/components/TransactionModuleView';

export default function HouseExpensesPage() {
  return (
    <AppShell>
      <TransactionModuleView
        moduleFilter="house"
        title="House Expenses"
        subtitle="Groceries, rent, electricity, water, internet, gas, maintenance, and furniture"
        defaultType="expense"
      />
    </AppShell>
  );
}
