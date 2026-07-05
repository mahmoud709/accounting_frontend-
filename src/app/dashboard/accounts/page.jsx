'use client';

import { AlertTriangle, BookOpenCheck, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { clearCreateAccountState, createAccount } from '@/store/slices/accountSlice';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';
const PAGE_SIZE = 15;

const getAuthToken = () => {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('omega_auth_token');
};

const accountTypeLabels = {
  Contractor: 'مقاول',
  Supplier: 'مورد',
  Engineer: 'مهندس',
  Vault: 'خزينة',
  Bank: 'بنك',
  Expense: 'مصروفات',
  Revenue: 'إيرادات',
};

const accountTypes = [
  { value: 'Bank', label: 'بنك' },
];

const quickBankNames = ['CIB', 'Bank Ahly', 'QNB', 'Banque Misr', 'AAIB'];

const initialForm = {
  name: '',
  type: 'Bank',
  companyName: '',
  accountNumber: '',
  currentBalance: '0.0000',
  allowOverdraft: false,
  phone: '',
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

export default function AccountsDirectoryPage() {
  const dispatch = useDispatch();
  const { createStatus, createError, lastCreatedAccount } = useSelector((state) => state.accounts);
  const [accounts, setAccounts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(true);
  const [form, setForm] = useState(initialForm);

  useEffect(() => {
    setPage(1);
  }, [query]);

  useEffect(() => {
    let isMounted = true;

    const loadAccounts = async () => {
      setStatus('loading');
      setError('');

      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (query.trim()) params.set('search', query.trim());

      try {
        const token = getAuthToken();
        const response = await fetch(`${API_BASE_URL}/api/accounts?${params.toString()}`, {
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          cache: 'no-store',
        });

        const payload = await response.json().catch(() => null);
        if (!response.ok) throw new Error(payload?.message || 'تعذر تحميل الحسابات');
        if (!isMounted) return;
        setAccounts(Array.isArray(payload.data) ? payload.data : []);
        setPagination(payload.pagination || null);
        setStatus('succeeded');
      } catch (requestError) {
        if (!isMounted) return;
        setError(requestError.message);
        setStatus('failed');
      }
    };

    const timeoutId = window.setTimeout(loadAccounts, 250);
    return () => {
      isMounted = false;
      window.clearTimeout(timeoutId);
    };
  }, [query, page, lastCreatedAccount]);

  const rows = useMemo(() => accounts, [accounts]);
  const isCreating = createStatus === 'loading';

  const updateForm = (field, value) => {
    dispatch(clearCreateAccountState());
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submitAccount = async (event) => {
    event.preventDefault();

    const payload = {
      name: form.name.trim(),
      type: form.type,
      companyName: form.companyName.trim(),
      accountNumber: form.accountNumber.trim(),
      currentBalance: form.currentBalance || '0.0000',
      allowOverdraft: Boolean(form.allowOverdraft),
      contactDetails: {
        phone: form.phone.trim(),
      },
    };

    const result = await dispatch(createAccount(payload));

    if (createAccount.fulfilled.match(result)) {
      setForm({ ...initialForm, type: form.type });
      setPage(1);
    }
  };

  return (
    <section className="mx-auto max-w-7xl space-y-5" dir="rtl">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-500">دليل الحسابات</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">كيانات الحسابات النشطة</h1>
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <button
            type="button"
            onClick={() => setShowCreateForm((value) => !value)}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            إضافة حساب
          </button>
          <label className="relative block lg:w-96">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-11 w-full rounded-md border border-slate-300 bg-white pr-10 pl-3 text-sm outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              placeholder="ابحث بالكود أو الاسم أو الشركة"
            />
          </label>
        </div>
      </div>

      {showCreateForm ? (
        <form onSubmit={submitAccount} className="rounded-md border border-slate-200 bg-white p-4 shadow-panel">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-lg font-black text-slate-950">إضافة حساب جديد</h2>
              <p className="mt-1 text-sm text-slate-500">هذه الشاشة مخصصة لإضافة حسابات البنوك فقط.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {quickBankNames.map((bankName) => (
                <button
                  key={bankName}
                  type="button"
                  onClick={() => setForm((current) => ({ ...current, type: 'Bank', name: bankName, companyName: bankName }))}
                  className="rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                >
                  {bankName}
                </button>
              ))}
            </div>
          </div>

          {createError ? (
            <div className="mt-4 flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
              <p className="font-semibold">{createError}</p>
            </div>
          ) : null}

          {lastCreatedAccount ? (
            <div className="mt-4 flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none" />
              <p className="font-semibold">تم إنشاء الحساب بنجاح: {lastCreatedAccount.name} <span dir="ltr">({lastCreatedAccount.code})</span></p>
            </div>
          ) : null}

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="hidden">
              <input type="hidden" value="Bank" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600">اسم الحساب</label>
              <input value={form.name} onChange={(event) => updateForm('name', event.target.value)} required minLength={2} className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10" placeholder="مثال: CIB أو Bank Ahly" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600">الشركة / الفرع</label>
              <input value={form.companyName} onChange={(event) => updateForm('companyName', event.target.value)} className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10" placeholder="اختياري" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600">الرصيد الافتتاحي</label>
              <input value={form.currentBalance} onChange={(event) => updateForm('currentBalance', event.target.value)} inputMode="decimal" className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-bold outline-none focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10" placeholder="0.0000" dir="ltr" />
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600">رقم الحساب البنكي (IBAN أو الرقم المحلي)</label>
              <input value={form.accountNumber} onChange={(event) => updateForm('accountNumber', event.target.value)} className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10" dir="ltr" placeholder="مثال: EG12345..." />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600">الهاتف (الفرع أو المندوب)</label>
              <input value={form.phone} onChange={(event) => updateForm('phone', event.target.value)} className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10" dir="ltr" />
            </div>
            <label className="flex h-11 items-center gap-3 self-end rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-700">
              <input type="checkbox" checked={form.allowOverdraft} onChange={(event) => updateForm('allowOverdraft', event.target.checked)} className="h-4 w-4 rounded border-slate-300" />
              السماح بالسحب على المكشوف
            </label>
          </div>

          <div className="mt-5 flex justify-end">
            <button type="submit" disabled={isCreating} className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-emerald-700 px-5 text-sm font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-400">
              {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              إنشاء الحساب
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-panel">
        {status === 'loading' ? (
          <div className="flex min-h-[220px] items-center justify-center text-sm font-semibold text-slate-500">
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            جاري تحميل الحسابات
          </div>
        ) : null}

        {status === 'failed' ? (
          <div className="flex items-start gap-3 p-5 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" />
            <div>
              <p className="font-semibold">تعذر تحميل الحسابات.</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        ) : null}

        {status === 'succeeded' && rows.length === 0 ? (
          <div className="p-8 text-center">
            <BookOpenCheck className="mx-auto h-8 w-8 text-slate-400" />
            <h2 className="mt-3 text-lg font-semibold text-ink">لا توجد حسابات مطابقة</h2>
            <p className="mt-1 text-sm text-slate-500">غيّر كلمة البحث أو أضف حسابًا جديدًا من النموذج بالأعلى.</p>
          </div>
        ) : null}

        {rows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-right text-xs font-bold text-slate-500">
                <tr className='text-right'>
                  <th className="px-4 py-3 text-right">الكود</th>
                  <th className="px-4 py-3 text-right">الاسم</th>
                  <th className="px-4 py-3 text-right">النوع</th>
                  <th className="px-4 py-3 text-right">الشركة</th>
                  <th className="px-4 py-3 text-right">الرصيد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white text-right">
                {rows.map((account) => (
                  <tr key={account._id || account.code} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-950 text-right"><span dir="ltr">{account.code}</span></td>
                    <td className="px-4 py-3 text-slate-700 text-right">{account.name}</td>
                    <td className="px-4 py-3 text-slate-600 text-right">{accountTypeLabels[account.type] || account.type}</td>
                    <td className="px-4 py-3 text-slate-600 text-right">{account.companyName || '-'}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-950" dir="rtl">{account.currentBalance}</td>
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
