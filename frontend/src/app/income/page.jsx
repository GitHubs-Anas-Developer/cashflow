import { AppShell } from '@/components/AppShell';
import { TransactionModuleView } from '@/components/TransactionModuleView';

export default function IncomePage() {
  return (
    <AppShell>
      <TransactionModuleView
        moduleFilter="income"
        title="Income & Earnings"
        subtitle="Track salary, business, freelance, and investment income across currencies"
        defaultType="income"
      />
    </AppShell>
  );
}
