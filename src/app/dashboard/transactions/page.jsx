'use client';

import { AlertTriangle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';
const PAGE_SIZE = 15;

const transactionTypeLabels = {
  Debit: 'مدين',
  Credit: 'دائن',
  Interest_Gain: 'فوائد بنكية',
};

const paymentMethodLabels = {
  Cash: 'نقدي',
  Bank_Transfer: 'تحويل بنكي',
  Check: 'شيك',
};

const getAuthToken = () => {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('omega_auth_token');
};

const formatMoney = (amount) => `EGP ${Number(amount || 0).toLocaleString('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`;

const formatDate = (value) => {
  if (!value) return '-';
  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.pages <= 1) return null;

  const pages = Array.from({ length: pagination.pages }, (_, index) => index + 1).filter((page) => {
    return page === 1 || page === pagination.pages || Math.abs(page - pagination.page) <= 2;
  });

  return (
    <div className="flex flex-col gap-4 border-t border-slate-100 px-5 py-4 md:flex-row md:items-center md:justify-between">
      <p className="text-sm font-semibold text-slate-600">
        عرض {(pagination.page - 1) * pagination.limit + 1}-{Math.min(pagination.page * pagination.limit, pagination.total)} من {pagination.total} عنصر
      </p>
      <div className="flex flex-wrap items-center gap-2" dir="ltr">
        <button type="button" onClick={() => onPageChange(pagination.page - 1)} disabled={pagination.page <= 1} className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-700 disabled:text-slate-300">
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages.map((page) => (
          <button key={page} type="button" onClick={() => onPageChange(page)} className={`inline-flex h-10 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-bold ${page === pagination.page ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
            {page}
          </button>
        ))}
        <button type="button" onClick={() => onPageChange(pagination.page + 1)} disabled={pagination.page >= pagination.pages} className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-700 disabled:text-slate-300">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const { globalSelectedAccountId: selectedAccountId, accounts } = useSelector((state) => state.accounts);

  useEffect(() => {
    let isMounted = true;

    const loadTransactions = async () => {
      setStatus('loading');
      setError('');

      try {
        const token = getAuthToken();
        const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
        if (selectedAccountId) {
          params.set('accountId', selectedAccountId);
        }
        const response = await fetch(`${API_BASE_URL}/api/transactions?${params.toString()}`, {
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          cache: 'no-store',
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) throw new Error(payload?.message || 'تعذر تحميل المعاملات');
        if (!isMounted) return;
        setTransactions(Array.isArray(payload.data) ? payload.data : []);
        setPagination(payload.pagination || null);
        setStatus('succeeded');
      } catch (requestError) {
        if (!isMounted) return;
        setError(requestError.message);
        setStatus('failed');
      }
    };

    loadTransactions();

    return () => {
      isMounted = false;
    };
  }, [page, selectedAccountId]);

  const selectedBankName = selectedAccountId ? accounts.find(a => a._id === selectedAccountId)?.name : null;

  return (
    <section className="mx-auto max-w-7xl space-y-5" dir="rtl">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-sm font-semibold text-slate-500">حركة الخزينة والبنوك</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">
          سجل المعاملات {selectedBankName ? `(${selectedBankName})` : ''}
        </h1>
      </div>

      <div className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-panel">
        {status === 'loading' ? (
          <div className="flex min-h-[240px] items-center justify-center text-sm font-semibold text-slate-500">
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            جاري تحميل المعاملات
          </div>
        ) : null}

        {status === 'failed' ? (
          <div className="m-5 flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" />
            <div>
              <p className="font-semibold">تعذر تحميل المعاملات.</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        ) : null}

        {status === 'succeeded' && transactions.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm font-semibold text-slate-500">لا توجد معاملات حتى الآن.</div>
        ) : null}

        {transactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-right text-xs font-bold text-slate-500">
                <tr>
                  <th className="px-4 py-3">رقم القيد</th>
                  <th className="px-4 py-3">النوع</th>
                  <th className="px-4 py-3">من حساب</th>
                  <th className="px-4 py-3">إلى حساب</th>
                  <th className="px-4 py-3">طريقة الدفع</th>
                  <th className="px-4 py-3 text-left">المبلغ</th>
                  <th className="px-4 py-3 text-left">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((transaction) => (
                  <tr key={transaction._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-950" dir="ltr">{transaction.transactionId}</td>
                    <td className="px-4 py-3 text-slate-700">{transactionTypeLabels[transaction.transactionType] || transaction.transactionType}</td>
                    <td className="px-4 py-3 text-slate-700">{transaction.sourceAccount?.name || '-'}</td>
                    <td className="px-4 py-3 text-slate-700">{transaction.destinationAccount?.name || '-'}</td>
                    <td className="px-4 py-3 text-slate-700">{paymentMethodLabels[transaction.paymentMethod] || transaction.paymentMethod}</td>
                    <td className="px-4 py-3 text-left font-extrabold tabular-nums text-slate-950" dir="ltr">{formatMoney(transaction.amount)}</td>
                    <td className="px-4 py-3 text-left tabular-nums text-slate-700" dir="ltr">{formatDate(transaction.date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>
    </section>
  );
}
