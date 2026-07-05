'use client';

import Link from 'next/link';
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, PlusCircle, ReceiptText } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';
const PAGE_SIZE = 15;
const TREASURY_TYPES = new Set(['Vault', 'Bank']);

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

const getMovementInfo = (transaction) => {
  const source = transaction.sourceAccount;
  const destination = transaction.destinationAccount;
  const isReceipt = destination && TREASURY_TYPES.has(destination.type);
  const treasuryAccount = isReceipt ? destination : source;
  const relatedAccount = isReceipt ? source : destination;
  const dateKey = transaction.date ? new Date(transaction.date).toISOString().slice(0, 10).replaceAll('-', '') : '00000000';
  const serial = String(transaction.transactionId || transaction._id || '').replace(/\D/g, '').slice(-5).padStart(5, '0');

  return {
    documentNo: `${isReceipt ? 'RCV' : 'PAY'}-${dateKey}-${serial}`,
    typeLabel: isReceipt ? 'سند قبض' : 'سند صرف',
    amountTone: isReceipt ? 'text-emerald-600' : 'text-rose-600',
    treasuryAccountName: treasuryAccount?.name || '-',
    relatedName: relatedAccount?.name || 'بدون جهة مقابلة',
  };
};

function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.pages <= 1) return null;

  const pages = Array.from({ length: pagination.pages }, (_, index) => index + 1).filter((page) => {
    return page === 1 || page === pagination.pages || Math.abs(page - pagination.page) <= 2;
  });

  return (
    <div className="flex flex-col gap-4 border-t border-slate-100 px-6 py-5 md:flex-row md:items-center md:justify-between">
      <p className="text-sm font-semibold text-slate-600">
        عرض {(pagination.page - 1) * pagination.limit + 1}-{Math.min(pagination.page * pagination.limit, pagination.total)} من {pagination.total} عنصر
      </p>
      <div className="flex flex-wrap items-center gap-2" dir="ltr">
        <button
          type="button"
          onClick={() => onPageChange(pagination.page - 1)}
          disabled={pagination.page <= 1}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-700 disabled:cursor-not-allowed disabled:text-slate-300"
          aria-label="الصفحة السابقة"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages.map((page) => (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            className={`inline-flex h-10 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-bold ${
              page === pagination.page
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {page}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onPageChange(pagination.page + 1)}
          disabled={pagination.page >= pagination.pages}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-700 disabled:cursor-not-allowed disabled:text-slate-300"
          aria-label="الصفحة التالية"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function TreasuryMovementsPage() {
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadMovements = async () => {
      setStatus('loading');
      setError('');

      try {
        const token = getAuthToken();
        const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
        const response = await fetch(`${API_BASE_URL}/api/transactions/treasury?${params.toString()}`, {
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          cache: 'no-store',
        });
        const payload = await response.json().catch(() => null);

        if (!response.ok) throw new Error(payload?.message || 'تعذر تحميل حركة الخزينة');
        if (!isMounted) return;

        setMovements(Array.isArray(payload.data) ? payload.data : []);
        setPagination(payload.pagination || null);
        setStatus('succeeded');
      } catch (requestError) {
        if (!isMounted) return;
        setError(requestError.message);
        setStatus('failed');
      }
    };

    loadMovements();

    return () => {
      isMounted = false;
    };
  }, [page]);

  const rows = useMemo(() => movements.map((transaction) => ({ transaction, info: getMovementInfo(transaction) })), [movements]);

  return (
    <section className="mx-auto max-w-7xl space-y-5" dir="rtl">
      <div className="flex items-center justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-semibold text-slate-500">الخزينة والبنوك</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">حركة الخزينة</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/dashboard/transactions/new?type=receipt" className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700">
            <PlusCircle className="h-4 w-4" />
            سند قبض
          </Link>
          <Link href="/dashboard/transactions/new?type=payment" className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700">
            <PlusCircle className="h-4 w-4" />
            سند صرف
          </Link>
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-slate-950 text-white">
            <ReceiptText className="h-5 w-5" />
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-panel">
        <div className="px-6 py-5">
          <h2 className="text-xl font-bold text-ink">حركة الخزينة</h2>
        </div>

        {status === 'loading' ? (
          <div className="flex min-h-[260px] items-center justify-center text-sm font-semibold text-slate-500">
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            جاري تحميل الحركة
          </div>
        ) : null}

        {status === 'failed' ? (
          <div className="mx-6 mb-6 flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" />
            <div>
              <p className="font-semibold">تعذر تحميل حركة الخزينة.</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        ) : null}

        {status === 'succeeded' && rows.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm font-semibold text-slate-500">لا توجد سندات خزينة حتى الآن.</div>
        ) : null}

        {rows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-white text-slate-500">
                <tr className="text-right text-xs font-bold">
                  <th className="px-6 py-3">رقم السند</th>
                  <th className="px-6 py-3">النوع</th>
                  <th className="px-6 py-3">الحساب</th>
                  <th className="px-6 py-3">البيان / الجهة</th>
                  <th className="px-6 py-3 text-left">المبلغ</th>
                  <th className="px-6 py-3 text-left">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(({ transaction, info }) => (
                  <tr key={transaction._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-bold text-slate-900" dir="ltr">{info.documentNo}</td>
                    <td className="px-6 py-3 text-slate-800">{info.typeLabel}</td>
                    <td className="px-6 py-3 text-slate-700">{info.treasuryAccountName}</td>
                    <td className="max-w-[420px] px-6 py-3 text-slate-700">
                      <span>{info.relatedName}</span>
                      {transaction.description ? <span className="text-slate-400"> - {transaction.description}</span> : null}
                    </td>
                    <td className={`px-6 py-3 text-left font-extrabold tabular-nums ${info.amountTone}`} dir="ltr">
                      {formatMoney(transaction.amount)}
                    </td>
                    <td className="px-6 py-3 text-left tabular-nums text-slate-700" dir="ltr">{formatDate(transaction.date)}</td>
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
