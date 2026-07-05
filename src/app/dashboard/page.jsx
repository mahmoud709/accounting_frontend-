'use client';
import { useState, useMemo, useEffect } from 'react';

import { AlertTriangle, ArrowDownLeft, ArrowRightLeft, ArrowUpRight, CheckCircle2, Clock, Landmark, Loader2, PieChart as PieChartIcon, Plus, Receipt, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { PieChart as RechartsPie, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAccounts, initializeGlobalAccount } from '@/store/slices/accountSlice';
import { fetchLedger } from '@/store/slices/transactionSlice';
import { fetchChecks } from '@/store/slices/checkSlice';
import { fetchAlerts, resolveAlert } from '@/store/slices/alertSlice';
import ExportButton from '@/components/dashboard/ExportButton';
import KpiCard from '@/components/dashboard/KpiCard';
import CashFlowChart from '@/components/dashboard/CashFlowChart';
import VirtualizedLedgerTable from '@/components/dashboard/VirtualizedLedgerTable';
import Link from 'next/link';

const formatMoney = (val) => new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' }).format(Number(val || 0));

export default function DashboardAnalyticsPage() {
  const dispatch = useDispatch();
  
  const { accounts, status: accountsStatus, globalSelectedAccountId: selectedAccountId } = useSelector((state) => state.accounts);
  const { ledger } = useSelector((state) => state.transactions);
  const { checks } = useSelector((state) => state.checks);
  const { alerts } = useSelector((state) => state.alerts);

  useEffect(() => {
    dispatch(initializeGlobalAccount());
    dispatch(fetchAccounts({ limit: 100 }));
    dispatch(fetchLedger({ limit: 100 }));
    dispatch(fetchChecks());
    dispatch(fetchAlerts());
  }, [dispatch]);

  // Export date state
  const [exportFromDate, setExportFromDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().slice(0, 10);
  });
  const [exportToDate, setExportToDate] = useState(() => new Date().toISOString().slice(0, 10));



  // Derived Data
  const bankAccounts = useMemo(() => accounts.filter((a) => a.type === 'Bank'), [accounts]);
  
  const totalLiquidity = useMemo(() => {
    if (selectedAccountId) {
      const acc = bankAccounts.find((a) => a._id === selectedAccountId);
      return acc ? Number(acc.currentBalance) : 0;
    }
    return bankAccounts.reduce((sum, acc) => sum + Number(acc.currentBalance || 0), 0);
  }, [bankAccounts, selectedAccountId]);

  const activeAccounts = useMemo(() => {
    if (selectedAccountId) return bankAccounts.filter((a) => a._id === selectedAccountId);
    return bankAccounts.filter(a => Number(a.currentBalance) > 0);
  }, [bankAccounts, selectedAccountId]);

  const filteredLedger = useMemo(() => {
    if (!selectedAccountId) return ledger;
    return ledger.filter(txn => 
      txn.sourceAccount?._id === selectedAccountId || 
      txn.destinationAccount?._id === selectedAccountId
    );
  }, [ledger, selectedAccountId]);

  // Checks Analytics
  const { totalReceivables, totalPayables } = useMemo(() => {
    let receivables = 0;
    let payables = 0;
    checks.forEach(check => {
      if (check.status === 'Pending') {
        if (check.type === 'Receivable') receivables += Number(check.amount);
        if (check.type === 'Payable') payables += Number(check.amount);
      }
    });
    return { totalReceivables: receivables, totalPayables: payables };
  }, [checks]);

  const urgentChecks = useMemo(() => {
    return checks.filter(check => {
      if (check.status !== 'Pending') return false;
      const pastDue = new Date(check.dueDate) < new Date(new Date().setHours(0,0,0,0));
      const diff = new Date(check.dueDate).setHours(0,0,0,0) - new Date().setHours(0,0,0,0);
      const dueSoon = diff >= 0 && diff <= 86400000; // 24 hours
      return pastDue || dueSoon;
    });
  }, [checks]);

  // Ledger Analytics (Last 30 Days roughly based on fetched ledger)
  // Week-over-week trend calculations
  const now = new Date();
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(now.getDate() - 7);
  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(now.getDate() - 14);

  const inflowCurrent = ledger.filter(txn => {
    const d = new Date(txn.date || txn.createdAt);
    return d >= sevenDaysAgo && d <= now && (txn.transactionType === 'Deposit' || txn.transactionType === 'Interest_Gain');
  }).reduce((sum, txn) => sum + Number(txn.amount), 0);
  const inflowPrev = ledger.filter(txn => {
    const d = new Date(txn.date || txn.createdAt);
    return d >= fourteenDaysAgo && d < sevenDaysAgo && (txn.transactionType === 'Deposit' || txn.transactionType === 'Interest_Gain');
  }).reduce((sum, txn) => sum + Number(txn.amount), 0);
  const outflowCurrent = ledger.filter(txn => {
    const d = new Date(txn.date || txn.createdAt);
    return d >= sevenDaysAgo && d <= now && txn.transactionType === 'Withdrawal';
  }).reduce((sum, txn) => sum + Number(txn.amount), 0);
  const outflowPrev = ledger.filter(txn => {
    const d = new Date(txn.date || txn.createdAt);
    return d >= fourteenDaysAgo && d < sevenDaysAgo && txn.transactionType === 'Withdrawal';
  }).reduce((sum, txn) => sum + Number(txn.amount), 0);
const inflowTrend = inflowCurrent - inflowPrev;
const outflowTrend = outflowCurrent - outflowPrev;

const inflowTrendLabel = `${inflowTrend >= 0 ? '+' : ''}${formatMoney(inflowTrend)}`;
const outflowTrendLabel = `${outflowTrend >= 0 ? '+' : ''}${formatMoney(outflowTrend)}`;

const inflowDirection = inflowTrend >= 0 ? 'up' : 'down';
const outflowDirection = outflowTrend >= 0 ? 'up' : 'down';
const { totalInflows, totalOutflows } = useMemo(() => {
  let inflows = 0;
  let outflows = 0;
  ledger.forEach(txn => {
    // If a specific bank is selected, only consider transactions related to it
    if (selectedAccountId && txn.sourceAccount?._id !== selectedAccountId && txn.destinationAccount?._id !== selectedAccountId) {
      return;
    }

    if (txn.transactionType === 'Deposit' || txn.transactionType === 'Interest_Gain') {
      inflows += Number(txn.amount);
    } else if (txn.transactionType === 'Withdrawal') {
      outflows += Number(txn.amount);
    } else if (txn.transactionType === 'Transfer') {
      // If no bank is selected, transfers between banks don't change global inflows/outflows
      if (selectedAccountId) {
        if (txn.destinationAccount?._id === selectedAccountId) inflows += Number(txn.amount);
        if (txn.sourceAccount?._id === selectedAccountId) outflows += Number(txn.amount);
      }
    }
  });
  return { totalInflows: inflows, totalOutflows: outflows };
}, [ledger, selectedAccountId]);

  const expensesByCategory = useMemo(() => {
    const categories = {};
    ledger.forEach(txn => {
      if (selectedAccountId && txn.sourceAccount?._id !== selectedAccountId && txn.destinationAccount?._id !== selectedAccountId) {
        return;
      }
      
      if (txn.transactionType === 'Withdrawal') {
        const amount = Number(txn.amount);
        let category = 'مصروفات غير مصنفة';
        const match = txn.description?.match(/^\[(.*?)\]/);
        if (match && match[1]) {
          category = match[1];
        } else if (txn.description?.includes('مصروفات عامة')) {
           category = 'مصروفات عامة';
        }
        categories[category] = (categories[category] || 0) + amount;
      }
    });
    
    return Object.entries(categories)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [ledger, selectedAccountId]);

  const filteredAlerts = useMemo(() => {
    let filtered = alerts.filter(a => !a.resolved);
    if (selectedAccountId) {
      filtered = filtered.filter(a => a.account === selectedAccountId || a.account?._id === selectedAccountId);
    }
    return filtered;
  }, [alerts, selectedAccountId]);

  const PIE_COLORS = ['#f43f5e', '#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#64748b', '#ec4899'];

  const maxFlow = Math.max(totalInflows, totalOutflows) || 1; // Prevent division by zero

  // Colors for the liquidity distribution bar
  const colors = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-cyan-500', 'bg-fuchsia-500'];

  if (accountsStatus === 'loading') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-7xl space-y-6 pb-10" dir="rtl">
      <div className="flex flex-col-reverse lg:flex-row gap-6 items-center justify-between bg-gradient-to-br from-slate-900 to-indigo-950 p-6 md:p-8 rounded-3xl shadow-xl text-white">
        
        {/* Export Filters (Bottom on mobile, Left on Desktop) */}
        <div className="flex flex-col sm:flex-row gap-3 items-center w-full lg:w-auto p-4 bg-white/10 rounded-2xl backdrop-blur-sm border border-white/5">
          <div className="flex gap-2 items-center w-full sm:w-auto">
            <label className="text-sm font-medium text-amber-100 whitespace-nowrap">من</label>
            <input type="date" value={exportFromDate} onChange={(e) => setExportFromDate(e.target.value)} className="w-full sm:w-auto rounded-md border border-amber-200/50 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500" />
          </div>
          <div className="flex gap-2 items-center w-full sm:w-auto">
            <label className="text-sm font-medium text-amber-100 whitespace-nowrap">إلى</label>
            <input type="date" value={exportToDate} onChange={(e) => setExportToDate(e.target.value)} className="w-full sm:w-auto rounded-md border border-amber-200/50 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500" />
          </div>
          <div className="w-full sm:w-auto mt-2 sm:mt-0">
             <ExportButton accountId={selectedAccountId || ''} fromDate={exportFromDate} toDate={exportToDate} />
          </div>
        </div>
        
        {/* Liquidity Display (Top on mobile, Right on Desktop) */}
        <div className="text-center lg:text-right w-full lg:w-auto">
          <p className="text-indigo-200 font-medium mb-2">{selectedAccountId ? 'السيولة المتاحة (الحساب المحدد)' : 'إجمالي السيولة المتاحة'}</p>
          <h1 className="text-4xl md:text-5xl font-black tabular-nums tracking-tight" dir="ltr">{formatMoney(totalLiquidity)}</h1>
        </div>

      </div>

      {urgentChecks.length > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-3xl p-6 md:p-8 shadow-sm">
          <h2 className="text-xl font-bold text-orange-900 mb-4">تنبيهات الشيكات العاجلة</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {urgentChecks.map(check => (
              <div key={check._id} className="bg-white border border-orange-100 p-4 rounded-2xl">{check.checkNumber} - {formatMoney(check.amount)}</div>
            ))}
          </div>
        </div>
      )}

      {filteredAlerts.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-3xl p-6 md:p-8 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="h-6 w-6 text-rose-600" />
            <h2 className="text-xl font-bold text-rose-900">تنبيهات عجز السيولة</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {filteredAlerts.map(alert => (
              <div key={alert._id} className="bg-white border border-rose-100 p-4 rounded-2xl flex justify-between items-start shadow-sm">
                <div>
                  <p className="font-bold text-slate-800">{alert.title}</p>
                  <p className="text-sm text-slate-600 mt-1">{alert.message}</p>
                </div>
                <button 
                  onClick={() => dispatch(resolveAlert(alert._id))}
                  className="px-3 py-1 bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold rounded-lg transition-colors"
                >
                  إخفاء التنبيه
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        <KpiCard icon={<ArrowDownLeft className="h-6 w-6" />} label="شيكات قبض (متوقعة)" value={formatMoney(totalReceivables)} />
        <KpiCard icon={<ArrowUpRight className="h-6 w-6" />} label="شيكات دفع (مطلوبة)" value={formatMoney(totalPayables)} />
        <KpiCard icon={<TrendingUp className="h-6 w-6" />} label="صافي الحركة" value={formatMoney(totalInflows - totalOutflows)} trend={inflowTrendLabel} trendDirection={inflowDirection} />
      </div>

      {/* Cash Flow Analysis */}
      <CashFlowChart ledger={filteredLedger} />

      {/* Ledger Table with virtualization */}
      <VirtualizedLedgerTable ledger={filteredLedger} />

      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
        <h2 className="text-lg font-bold mb-6">تحليل المصروفات</h2>
        <div className="h-80 w-full">
          {expensesByCategory.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <RechartsPie>
                <Pie 
                  data={expensesByCategory} 
                  dataKey="value" 
                  nameKey="name" 
                  cx="50%" 
                  cy="45%" 
                  innerRadius={75}
                  outerRadius={105} 
                  paddingAngle={3}
                  stroke="none"
                >
                  {expensesByCategory.map((entry, index) => <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip 
                  formatter={(value) => formatMoney(value)}
                  contentStyle={{ 
                    borderRadius: '16px', 
                    border: 'none', 
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)', 
                    padding: '12px 20px',
                    direction: 'rtl',
                    textAlign: 'right'
                  }}
                  itemStyle={{ fontWeight: '700', color: '#1e293b' }}
                />
                <Legend 
                  iconType="circle" 
                  layout="horizontal" 
                  verticalAlign="bottom"
                  wrapperStyle={{ 
                    fontSize: '13px', 
                    fontWeight: '600', 
                    paddingTop: '20px',
                    color: '#475569'
                  }} 
                />
              </RechartsPie>
            </ResponsiveContainer>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-slate-400">
              <PieChartIcon className="h-12 w-12 mb-3 opacity-20" />
              <p className="text-sm font-semibold text-center">لا توجد مصروفات (سحب) مسجلة في الفترة الحالية</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
