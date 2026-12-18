import { AppShell } from '@/components/AppShell';
import { LoanModuleView } from '@/components/LoanModuleView';

export default function MoneyBorrowedPage() {
  return (
    <AppShell>
      <LoanModuleView
        direction="borrowed"
        title="Money Borrowed (Payables)"
        subtitle="Track borrowed funds, lenders, due dates, and repayment schedules"
      />
    </AppShell>
  );
}
