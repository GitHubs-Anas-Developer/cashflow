import { AppShell } from '@/components/AppShell';
import { LoanModuleView } from '@/components/LoanModuleView';

export default function MoneyGivenPage() {
  return (
    <AppShell>
      <LoanModuleView
        direction="given"
        title="Money Given (Receivables)"
        subtitle="Track money lent to others, due dates, partial repayments, and overdue status"
      />
    </AppShell>
  );
}
