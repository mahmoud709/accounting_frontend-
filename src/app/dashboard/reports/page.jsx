'use client';

import { useCallback, useMemo, useState } from 'react';
import AccountStatement from '@/components/reporting/AccountStatement';
import PrintReportWrapper from '@/components/reporting/PrintReportWrapper';

const emptySummary = {
  totalInflowLabel: 'EGP 0.00',
  totalOutflowLabel: 'EGP 0.00',
  netPositionLabel: 'EGP 0.00',
  openingBalanceLabel: 'EGP 0.00',
  closingBalanceLabel: 'EGP 0.00',
  rowsCount: 0,
  selectedAccount: null,
  fromDate: '',
  toDate: '',
};

export default function ReportsPage() {
  const [summary, setSummary] = useState(emptySummary);
  const [selectedAccount, setSelectedAccount] = useState(null);

  const handleSummaryChange = useCallback((nextSummary) => {
    setSummary(nextSummary);
  }, []);

  const handleAccountChange = useCallback((account) => {
    setSelectedAccount(account);
  }, []);

  const periodLabel = useMemo(() => {
    if (!summary.fromDate && !summary.toDate) return '';
    return `${summary.fromDate || 'البداية'} إلى ${summary.toDate || 'اليوم'}`;
  }, [summary.fromDate, summary.toDate]);

  return (
    <section className="mx-auto max-w-7xl space-y-5" dir="rtl">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-sm font-semibold text-slate-500">التقارير المالية</p>
        <h1 className="mt-1 text-2xl font-black text-ink">كشف الحساب المباشر</h1>
      </div>

      <PrintReportWrapper selectedAccount={selectedAccount} periodLabel={periodLabel} summary={summary}>
        <AccountStatement onSummaryChange={handleSummaryChange} onAccountChange={handleAccountChange} />
      </PrintReportWrapper>
    </section>
  );
}
