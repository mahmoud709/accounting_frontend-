'use client';

import { AlertTriangle, ChevronsUpDown, Loader2, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAccounts } from '@/store/slices/accountSlice';
import { clearAccountStatement, fetchAccountStatement } from '@/store/slices/transactionSlice';

const REPORTABLE_TYPES = new Set(['Contractor', 'Supplier', 'Bank', 'Vault', 'Engineer']);
const SCALE = 10000n;

const accountTypeLabels = {
  Contractor: 'مقاول',
  Supplier: 'مورد',
  Bank: 'بنك',
  Vault: 'خزينة',
  Engineer: 'مهندس / موظف',
};

const parseMoney = (value) => {
  const normalized = String(value ?? '0').trim();
  const sign = normalized.startsWith('-') ? -1n : 1n;
  const unsigned = normalized.replace('-', '');
  const [whole = '0', decimals = ''] = unsigned.split('.');
  const safeWhole = whole.replace(/\D/g, '') || '0';
  const safeDecimals = `${decimals.replace(/\D/g, '')}0000`.slice(0, 4);
  return sign * (BigInt(safeWhole) * SCALE + BigInt(safeDecimals || '0'));
};

const formatMoneyUnits = (units) => {
  const value = typeof units === 'bigint' ? units : parseMoney(units);
  const sign = value < 0n ? '-' : '';
  const absolute = value < 0n ? -value : value;
  const whole = absolute / SCALE;
  const decimals = String(absolute % SCALE).padStart(4, '0').slice(0, 2);
  return `${sign}EGP ${whole.toLocaleString('en-US')}.${decimals}`;
};

const formatDate = (value) => {
  if (!value) return '-';
  return new Intl.DateTimeFormat('ar-EG', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(value));
};

const toDateInputValue = (date) => date.toISOString().slice(0, 10);

const getDocumentReference = (transaction) => {
  const details = transaction.paymentDetails || {};
  return details.checkNumber || details.transferReference || details.bankName || transaction.transactionId || '-';
};

const getNarrative = (transaction, selectedAccountId) => {
  const isDebit = transaction.destinationAccount?._id === selectedAccountId;
  const counterpart = isDebit ? transaction.sourceAccount : transaction.destinationAccount;
  const counterpartName = counterpart?.name ? ` - ${counterpart.name}` : '';
  return `${transaction.description || 'حركة مالية'}${counterpartName}`;
};

const getRunningBalance = (transaction, selectedAccountId, fallbackRunning) => {
  if (transaction.destinationAccount?._id === selectedAccountId && transaction.balanceAfterDest != null) {
    return parseMoney(transaction.balanceAfterDest);
  }

  if (transaction.sourceAccount?._id === selectedAccountId && transaction.balanceAfterSource != null) {
    return parseMoney(transaction.balanceAfterSource);
  }

  return fallbackRunning;
};

export const buildStatementRows = (transactions, selectedAccount) => {
  if (!selectedAccount?._id) return [];

  const selectedAccountId = selectedAccount._id;
  const ordered = [...transactions].sort((left, right) => {
    const leftDate = new Date(left.date || left.createdAt || 0).getTime();
    const rightDate = new Date(right.date || right.createdAt || 0).getTime();
    if (leftDate !== rightDate) return leftDate - rightDate;
    return String(left.transactionId || '').localeCompare(String(right.transactionId || ''));
  });

  const periodNet = ordered.reduce((sum, transaction) => {
    const amount = parseMoney(transaction.amount);
    return sum + (transaction.destinationAccount?._id === selectedAccountId ? amount : -amount);
  }, 0n);
  let running = parseMoney(selectedAccount.currentBalance) - periodNet;

  return ordered.map((transaction) => {
    const amount = parseMoney(transaction.amount);
    const isDebit = transaction.destinationAccount?._id === selectedAccountId;
    const signedAmount = isDebit ? amount : -amount;
    running += signedAmount;
    const runningBalance = getRunningBalance(transaction, selectedAccountId, running);
    running = runningBalance;

    return {
      id: transaction._id,
      date: transaction.date,
      createdAt: transaction.createdAt,
      narrative: getNarrative(transaction, selectedAccountId),
      reference: getDocumentReference(transaction),
      debit: isDebit ? amount : 0n,
      credit: isDebit ? 0n : amount,
      runningBalance,
      transaction,
    };
  });
};

export const summarizeStatementRows = (rows, selectedAccount) => {
  const totalInflow = rows.reduce((sum, row) => sum + row.debit, 0n);
  const totalOutflow = rows.reduce((sum, row) => sum + row.credit, 0n);
  const netPosition = totalInflow - totalOutflow;

  // Calculate opening balance: currentBalance minus the net effect of all transactions in period
  const currentBalance = parseMoney(selectedAccount?.currentBalance ?? '0');
  const periodNet = totalInflow - totalOutflow;
  const closingBalance = rows.length > 0 ? rows[rows.length - 1].runningBalance : currentBalance;
  const openingBalance = rows.length > 0
    ? closingBalance - periodNet
    : currentBalance;

  return {
    totalInflow,
    totalOutflow,
    netPosition,
    openingBalance,
    closingBalance,
    totalInflowLabel: formatMoneyUnits(totalInflow),
    totalOutflowLabel: formatMoneyUnits(totalOutflow),
    netPositionLabel: formatMoneyUnits(netPosition),
    openingBalanceLabel: formatMoneyUnits(openingBalance),
    closingBalanceLabel: formatMoneyUnits(closingBalance),
    rowsCount: rows.length,
  };
};

export { formatMoneyUnits };

export default function AccountStatement({ onSummaryChange, onAccountChange, preselectedAccount = null, hideSelector = false }) {
  const dispatch = useDispatch();
  const searchRef = useRef(null);
  const { accounts, accountsStatus, accountsError } = useSelector((state) => state.accounts);
  const { statementEntries, statementStatus, statementError } = useSelector((state) => state.transactions);

  const [search, setSearch] = useState('');
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(preselectedAccount);
  const [fromDate, setFromDate] = useState(() => {
    const date = new Date();
    date.setMonth(date.getMonth() - 1);
    return toDateInputValue(date);
  });
  const [toDate, setToDate] = useState(() => toDateInputValue(new Date()));

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      dispatch(fetchAccounts({ search, limit: 100 }));
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, search]);

  useEffect(() => {
    if (!selectedAccount?._id) {
      dispatch(clearAccountStatement());
      return;
    }

    dispatch(fetchAccountStatement({
      accountId: selectedAccount._id,
      fromDate,
      toDate,
    }));
  }, [dispatch, selectedAccount, fromDate, toDate]);

  const reportableAccounts = useMemo(() => {
    return accounts.filter((account) => REPORTABLE_TYPES.has(account.type));
  }, [accounts]);

  const rows = useMemo(() => buildStatementRows(statementEntries, selectedAccount), [statementEntries, selectedAccount]);
  const summary = useMemo(() => summarizeStatementRows(rows, selectedAccount), [rows, selectedAccount]);

  useEffect(() => {
    onSummaryChange?.({ ...summary, selectedAccount, fromDate, toDate });
  }, [summary, selectedAccount, fromDate, toDate, onSummaryChange]);

  useEffect(() => {
    onAccountChange?.(selectedAccount);
  }, [selectedAccount, onAccountChange]);

  const selectAccount = useCallback((account) => {
    setSelectedAccount(account);
    setSearch(`${account.code} - ${account.name}`);
    setIsSelectorOpen(false);
  }, []);

  const clearSelection = () => {
    setSelectedAccount(null);
    setSearch('');
    setIsSelectorOpen(true);
    searchRef.current?.focus();
  };

  return (
    <section className="space-y-4" dir="rtl">
      <div className="statement-controls grid gap-4 rounded-md border border-slate-200 bg-white p-4 shadow-panel lg:grid-cols-[1.5fr_1fr_1fr]">
        <div className="relative">
          <label htmlFor="accountSearch" className="mb-1.5 block text-xs font-bold text-slate-600">
            اختيار الحساب
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              id="accountSearch"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setIsSelectorOpen(true);
                if (selectedAccount) setSelectedAccount(null);
              }}
              onFocus={() => setIsSelectorOpen(true)}
              className="h-11 w-full rounded-md border border-slate-300 bg-white pr-10 pl-20 text-sm outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10"
              placeholder="ابحث بالكود أو اسم المقاول أو البنك أو الخزينة"
              autoComplete="off"
            />
            <button
              type="button"
              onClick={() => (selectedAccount ? clearSelection() : setIsSelectorOpen((value) => !value))}
              className="absolute left-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
              aria-label={selectedAccount ? 'مسح الحساب المختار' : 'فتح قائمة الحسابات'}
            >
              {selectedAccount ? <X className="h-4 w-4" /> : <ChevronsUpDown className="h-4 w-4" />}
            </button>
          </div>

          {isSelectorOpen ? (
            <div className="absolute z-30 mt-2 max-h-72 w-full overflow-y-auto rounded-md border border-slate-200 bg-white py-2 shadow-xl">
              {accountsStatus === 'loading' ? (
                <div className="flex items-center px-3 py-3 text-sm font-semibold text-slate-500">
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  جاري البحث في الحسابات
                </div>
              ) : null}

              {accountsStatus === 'failed' ? (
                <div className="px-3 py-3 text-sm font-semibold text-red-600">{accountsError}</div>
              ) : null}

              {accountsStatus !== 'loading' && reportableAccounts.length === 0 ? (
                <div className="px-3 py-3 text-sm font-semibold text-slate-500">لا توجد حسابات مطابقة للتقرير.</div>
              ) : null}

              {reportableAccounts.map((account) => (
                <button
                  key={account._id}
                  type="button"
                  onClick={() => selectAccount(account)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-right text-sm hover:bg-slate-50"
                >
                  <span>
                    <span className="block font-bold text-slate-950">{account.name}</span>
                    <span className="mt-0.5 block text-xs text-slate-500" dir="ltr">{account.code}</span>
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">
                    {accountTypeLabels[account.type] || account.type}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div>
          <label htmlFor="fromDate" className="mb-1.5 block text-xs font-bold text-slate-600">
            من تاريخ
          </label>
          <input
            id="fromDate"
            type="date"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
            className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10"
          />
        </div>

        <div>
          <label htmlFor="toDate" className="mb-1.5 block text-xs font-bold text-slate-600">
            إلى تاريخ
          </label>
          <input
            id="toDate"
            type="date"
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
            className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10"
          />
        </div>
      </div>

      {/* Bank-style statement header */}
      {selectedAccount ? (
        <div className="statement-header overflow-hidden rounded-md border border-emerald-200 bg-white shadow-panel">
          <div className="bg-gradient-to-l from-emerald-600 to-emerald-700 px-4 py-3">
            <h3 className="text-sm font-black text-white">بيانات الحساب</h3>
          </div>
          <div className="grid grid-cols-2 gap-px bg-emerald-100 sm:grid-cols-3 lg:grid-cols-6">
            <div className="flex flex-col gap-1 bg-white px-4 py-3">
              <span className="text-[11px] font-bold text-emerald-700">كود الحساب</span>
              <span className="text-sm font-black text-slate-950" dir="ltr">{selectedAccount.code}</span>
            </div>
            <div className="flex flex-col gap-1 bg-white px-4 py-3">
              <span className="text-[11px] font-bold text-emerald-700">اسم الحساب</span>
              <span className="text-sm font-black text-slate-950">{selectedAccount.name}</span>
            </div>
            <div className="flex flex-col gap-1 bg-white px-4 py-3">
              <span className="text-[11px] font-bold text-emerald-700">نوع الحساب</span>
              <span className="text-sm font-black text-slate-950">{accountTypeLabels[selectedAccount.type] || selectedAccount.type}</span>
            </div>
            <div className="flex flex-col gap-1 bg-white px-4 py-3">
              <span className="text-[11px] font-bold text-emerald-700">الرصيد الافتتاحي</span>
              <span className="text-sm font-black text-emerald-700 tabular-nums" dir="ltr">{summary.openingBalanceLabel}</span>
            </div>
            <div className="flex flex-col gap-1 bg-white px-4 py-3">
              <span className="text-[11px] font-bold text-emerald-700">الرصيد الختامي</span>
              <span className="text-sm font-black text-slate-950 tabular-nums" dir="ltr">{summary.closingBalanceLabel}</span>
            </div>
            <div className="flex flex-col gap-1 bg-white px-4 py-3">
              <span className="text-[11px] font-bold text-emerald-700">الفترة</span>
              <span className="text-xs font-bold text-slate-700">{formatDate(fromDate)} → {formatDate(toDate)}</span>
            </div>
          </div>
        </div>
      ) : null}

      <div className="statement-table overflow-hidden print:overflow-visible rounded-md border border-slate-200 bg-white shadow-panel print:shadow-none print:border-none">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-950">كشف الحساب</h2>
            <p className="mt-1 text-sm text-slate-500">
              {selectedAccount ? `${selectedAccount.name} - ${selectedAccount.code}` : 'اختر حسابًا لعرض الحركات'}
            </p>
          </div>
          <div className="text-sm font-bold text-slate-600">عدد الحركات: {summary.rowsCount}</div>
        </div>

        {statementStatus === 'loading' ? (
          <div className="flex min-h-[300px] items-center justify-center text-sm font-semibold text-slate-500">
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            جاري تحميل كشف الحساب
          </div>
        ) : null}

        {statementStatus === 'failed' ? (
          <div className="m-4 flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" />
            <div>
              <p className="font-bold">تعذر تحميل كشف الحساب.</p>
              <p className="mt-1">{statementError?.message || 'حدث خطأ غير متوقع'}</p>
            </div>
          </div>
        ) : null}

        {statementStatus !== 'loading' && selectedAccount && rows.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm font-bold text-slate-500">لا توجد حركات في الفترة المحددة.</div>
        ) : null}

        {!selectedAccount ? (
          <div className="px-4 py-12 text-center text-sm font-bold text-slate-500">ابدأ باختيار حساب من الأعلى.</div>
        ) : null}

        {rows.length > 0 ? (
          <div className="max-h-[64vh] overflow-auto print:max-h-none print:overflow-visible">
            <table className="min-w-full border-collapse text-sm print:text-xs">
              <thead className="sticky top-0 z-10 bg-emerald-700 text-xs font-black text-white print:static print:bg-emerald-700 print:text-white">
                <tr className="text-right">
                  <th className="whitespace-nowrap px-3 py-3 border-l border-emerald-600">تاريخ الحركة</th>
                  <th className="whitespace-nowrap px-3 py-3 border-l border-emerald-600">تاريخ الحق</th>
                  <th className="min-w-[300px] print:min-w-0 print:w-[30%] px-3 py-3 border-l border-emerald-600">وصف الحركة</th>
                  <th className="whitespace-nowrap px-3 py-3 border-l border-emerald-600 text-left">مدين</th>
                  <th className="whitespace-nowrap px-3 py-3 border-l border-emerald-600 text-left">دائن</th>
                  <th className="whitespace-nowrap px-3 py-3 text-left">الرصيد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 print:divide-slate-200">
                {rows.map((row, index) => (
                  <tr key={row.id} className={`hover:bg-emerald-50/50 print:hover:bg-white ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}`}>
                    <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-slate-700" dir="ltr">{formatDate(row.date)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-slate-700" dir="ltr">{formatDate(row.createdAt)}</td>
                    <td className="px-3 py-2.5 text-slate-700">{row.narrative}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-left font-extrabold tabular-nums text-emerald-700 print:text-black" dir="ltr">
                      {row.debit > 0n ? formatMoneyUnits(row.debit) : '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-left font-extrabold tabular-nums text-rose-700 print:text-black" dir="ltr">
                      {row.credit > 0n ? formatMoneyUnits(row.credit) : '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-left font-black tabular-nums text-slate-950" dir="ltr">
                      {formatMoneyUnits(row.runningBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-emerald-50 text-sm font-black text-slate-900 border-t-2 border-emerald-200">
                <tr>
                  <td colSpan={3} className="px-3 py-3 text-right font-black text-emerald-800">الإجمالي للفترة</td>
                  <td className="px-3 py-3 text-left text-emerald-700" dir="ltr">{summary.totalInflowLabel}</td>
                  <td className="px-3 py-3 text-left text-rose-700" dir="ltr">{summary.totalOutflowLabel}</td>
                  <td className="px-3 py-3 text-left font-black" dir="ltr">{summary.closingBalanceLabel}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : null}
      </div>
    </section>
  );
}
