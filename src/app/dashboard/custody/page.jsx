'use client';

import { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAccounts, createAccount } from '@/store/slices/accountSlice';
import { submitTransaction } from '@/store/slices/transactionSlice';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Wallet, Plus, ArrowDownRight, ArrowUpRight, ArrowDownLeft, Loader2, Landmark, UserCog, CheckCircle2, AlertTriangle, Trash2, FileText, X, FolderKanban, Filter } from 'lucide-react';
import AccountStatement from '@/components/reporting/AccountStatement';

const formatMoney = (val) => new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' }).format(Number(val || 0));

const newAccountSchema = z.object({
  name: z.string().trim().min(3, 'الاسم مطلوب'),
  type: z.enum(['Engineer', 'Vault']),
  lowBalanceThreshold: z.string().optional().default('0'),
  project: z.string().optional().default(''),
});

const transferSchema = z.object({
  sourceAccountId: z.string().min(1, 'الحساب البنكي مطلوب'),
  amount: z.string().regex(/^\d+(\.\d{1,4})?$/, 'مبلغ غير صالح').refine((val) => Number(val) > 0, 'يجب أن يكون أكبر من صفر'),
  description: z.string().min(3, 'البيان مطلوب'),
});

const returnSchema = z.object({
  destinationAccountId: z.string().min(1, 'الحساب المُراد الرد إليه مطلوب'),
  amount: z.string().regex(/^\d+(\.\d{1,4})?$/, 'مبلغ غير صالح').refine((val) => Number(val) > 0, 'يجب أن يكون أكبر من صفر'),
  description: z.string().min(3, 'البيان مطلوب'),
});

const settleSchema = z.object({
  invoices: z.array(z.object({
    amount: z.string().regex(/^\d+(\.\d{1,4})?$/, 'مبلغ غير صالح').refine((val) => Number(val) > 0, 'يجب أن يكون أكبر من صفر'),
    description: z.string().min(3, 'وصف المصروفات مطلوب'),
    category: z.string().optional().default('مصروفات عامة'),
  })).min(1, 'يجب إدخال فاتورة واحدة على الأقل')
});

export default function CustodyPage() {
  const dispatch = useDispatch();
  
  const { accounts, accountsStatus } = useSelector((state) => state.accounts);
  
  const [activeTab, setActiveTab] = useState('Engineer'); // Engineer or Vault
  const [selectedCustody, setSelectedCustody] = useState(null);
  const [actionType, setActionType] = useState(null); // 'Give', 'Settle', or 'Return'
  const [showNewAccountForm, setShowNewAccountForm] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [projectFilter, setProjectFilter] = useState('__all__');
  const [showProjectManager, setShowProjectManager] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null); // { id, name }

  useEffect(() => {
    dispatch(fetchAccounts({ limit: 200 }));
  }, [dispatch]);

  const bankAccounts = useMemo(() => accounts.filter(a => a.type === 'Bank'), [accounts]);
  const custodyAccounts = useMemo(() => {
    let filtered = accounts.filter(a => a.type === activeTab);
    if (projectFilter !== '__all__') {
      filtered = filtered.filter(a => (a.project || '') === projectFilter);
    }
    return filtered;
  }, [accounts, activeTab, projectFilter]);

  const allProjects = useMemo(() => {
    const projects = new Set();
    accounts.filter(a => a.type === activeTab).forEach(a => { if (a.project) projects.add(a.project); });
    return [...projects].sort();
  }, [accounts, activeTab]);

  // Database-based project list
  const [dbProjects, setDbProjects] = useState([]);

  const API = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';
  const getToken = () => typeof window !== 'undefined' ? localStorage.getItem('omega_auth_token') : null;

  const fetchProjects = async () => {
    try {
      const res = await fetch(`${API}/api/projects`, { headers: { Authorization: `Bearer ${getToken()}` } });
      const data = await res.json();
      if (data.success) setDbProjects(data.data);
    } catch { /* silent */ }
  };

  useEffect(() => { fetchProjects(); }, []);

  const mergedProjects = useMemo(() => {
    const set = new Set([...dbProjects.map(p => p.name), ...allProjects]);
    return [...set].sort((a, b) => a.localeCompare(b, 'ar'));
  }, [dbProjects, allProjects]);

  const addProject = async (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      await fetch(`${API}/api/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ name: trimmed }),
      });
      fetchProjects();
    } catch { /* silent */ }
  };

  const removeProject = async (id) => {
    try {
      await fetch(`${API}/api/projects/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      fetchProjects();
    } catch { /* silent */ }
  };

  const groupedAccounts = useMemo(() => {
    const groups = {};
    custodyAccounts.forEach(a => {
      const key = a.project || 'بدون مشروع';
      if (!groups[key]) groups[key] = [];
      groups[key].push(a);
    });
    return Object.entries(groups).sort(([a], [b]) => a === 'بدون مشروع' ? 1 : b === 'بدون مشروع' ? -1 : a.localeCompare(b, 'ar'));
  }, [custodyAccounts]);

  const newAccountForm = useForm({
    resolver: zodResolver(newAccountSchema),
    defaultValues: { type: 'Engineer', name: '', lowBalanceThreshold: '', project: '' }
  });

  const transferForm = useForm({
    resolver: zodResolver(transferSchema),
    defaultValues: { sourceAccountId: '', amount: '', description: '' }
  });

  const returnForm = useForm({
    resolver: zodResolver(returnSchema),
    defaultValues: { destinationAccountId: '', amount: '', description: 'رد متبقي العهدة' }
  });

  const settleForm = useForm({
    resolver: zodResolver(settleSchema),
    defaultValues: { invoices: [{ amount: '', description: '', category: 'مصروفات عامة' }] }
  });

  const { fields, append, remove } = useFieldArray({
    control: settleForm.control,
    name: 'invoices',
  });

  const handleCreateAccount = async (data) => {
    setErrorMsg('');
    try {
      const payload = {
        ...data,
        lowBalanceThreshold: Number(data.lowBalanceThreshold || 0),
      };
      await dispatch(createAccount(payload)).unwrap();
      newAccountForm.reset();
      setShowNewAccountForm(false);
      dispatch(fetchAccounts({ limit: 200 }));
    } catch (err) {
      setErrorMsg(err?.message || 'تعذر إنشاء الحساب');
    }
  };

  const handleGiveCustody = async (data) => {
    setErrorMsg('');
    try {
      await dispatch(submitTransaction({
        transactionType: 'Transfer',
        paymentMethod: 'Bank_Transfer',
        sourceAccount: data.sourceAccountId,
        destinationAccount: selectedCustody._id,
        amount: data.amount,
        description: data.description,
        paymentDetails: { transferReference: 'تحويل عهدة نقدي/بنكي' },
        date: new Date().toISOString()
      })).unwrap();
      
      transferForm.reset();
      setSelectedCustody(null);
      setActionType(null);
      dispatch(fetchAccounts({ limit: 200 }));
    } catch (err) {
      const detailsText = err?.details?.map(d => d.message).join('، ') || '';
      setErrorMsg((err?.message || 'حدث خطأ أثناء الصرف') + (detailsText ? `: ${detailsText}` : ''));
    }
  };

  const handleReturnCustody = async (data) => {
    setErrorMsg('');
    try {
      await dispatch(submitTransaction({
        transactionType: 'Transfer',
        paymentMethod: 'Cash',
        sourceAccount: selectedCustody._id,
        destinationAccount: data.destinationAccountId,
        amount: data.amount,
        description: data.description,
        paymentDetails: { transferReference: 'رد عهدة نقدي/بنكي' },
        date: new Date().toISOString()
      })).unwrap();
      
      returnForm.reset();
      setSelectedCustody(null);
      setActionType(null);
      dispatch(fetchAccounts({ limit: 200 }));
    } catch (err) {
      const detailsText = err?.details?.map(d => d.message).join('، ') || '';
      setErrorMsg((err?.message || 'حدث خطأ أثناء الرد') + (detailsText ? `: ${detailsText}` : ''));
    }
  };

  const handleSettleCustody = async (data) => {
    setErrorMsg('');
    try {
      await Promise.all(data.invoices.map(invoice => {
        const finalDescription = `[${invoice.category}] ${invoice.description}`;
        return dispatch(submitTransaction({
          transactionType: 'Withdrawal',
          paymentMethod: 'Cash',
          sourceAccount: selectedCustody._id,
          amount: invoice.amount,
          description: finalDescription,
        })).unwrap();
      }));
      
      settleForm.reset();
      setSelectedCustody(null);
      setActionType(null);
      dispatch(fetchAccounts({ limit: 200 }));
    } catch (err) {
      const detailsText = err?.details?.map(d => d.message).join('، ') || '';
      setErrorMsg((err?.message || 'حدث خطأ أثناء التسوية') + (detailsText ? `: ${detailsText}` : ''));
    }
  };

  return (
    <section className="mx-auto max-w-7xl space-y-6 pb-10" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Wallet className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">إدارة العُهد النقدية</h1>
            <p className="text-sm text-slate-500 font-medium mt-1">تتبع وتسوية الأموال المسلمة للمهندسين والخزائن الفرعية.</p>
          </div>
        </div>
        <button 
          onClick={() => { setShowNewAccountForm(!showNewAccountForm); newAccountForm.setValue('type', activeTab); }} 
          className="flex h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-6 text-sm font-bold text-white hover:bg-indigo-700 shadow-md shadow-indigo-500/20"
        >
          <Plus className="h-4 w-4" /> إضافة {activeTab === 'Engineer' ? 'مهندس/موظف' : 'خزينة فرعية'}
        </button>
      </div>

      {/* New Custody Account Form */}
      {showNewAccountForm && (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-6 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-indigo-900">تسجيل عهدة جديدة ({activeTab === 'Engineer' ? 'لموظف' : 'لخزينة'})</h2>
          <form onSubmit={newAccountForm.handleSubmit(handleCreateAccount)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">الاسم</label>
                <input {...newAccountForm.register('name')} placeholder="اسم الموظف أو الخزينة" className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
                {newAccountForm.formState.errors.name && <p className="mt-1 text-xs text-red-600">{newAccountForm.formState.errors.name.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">المشروع</label>
                <select {...newAccountForm.register('project')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500">
                  <option value="">بدون مشروع</option>
                  {mergedProjects.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">مؤشر خطر التوقف (تنبيه إذا قل الرصيد عن)</label>
                <input {...newAccountForm.register('lowBalanceThreshold')} type="number" min="0" placeholder="مثال: 500 (اختياري)" className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { setShowNewAccountForm(false); newAccountForm.reset(); }} className="h-11 rounded-md bg-white border border-indigo-200 px-6 font-bold text-indigo-600 hover:bg-indigo-50 min-w-24 transition-colors">
                إلغاء
              </button>
              <button type="submit" disabled={newAccountForm.formState.isSubmitting} className="h-11 rounded-md bg-indigo-600 px-6 font-bold text-white hover:bg-indigo-700 disabled:opacity-50 min-w-32 transition-colors">
                {newAccountForm.formState.isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : 'حفظ'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Action Modals */}
      {selectedCustody && actionType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className={`w-full ${actionType === 'Statement' ? 'max-w-5xl max-h-[90vh] overflow-y-auto' : 'max-w-2xl'} rounded-2xl bg-white p-6 shadow-2xl relative`}>
            {actionType === 'Statement' && (
              <button onClick={() => { setSelectedCustody(null); setActionType(null); }} className="absolute top-6 left-6 p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors">
                <X className="h-5 w-5" />
              </button>
            )}
            
            <h2 className={`mb-6 text-xl font-bold flex items-center gap-2 ${actionType === 'Give' ? 'text-emerald-700' : actionType === 'Return' ? 'text-orange-600' : actionType === 'Statement' ? 'text-indigo-700' : 'text-rose-700'}`}>
              {actionType === 'Give' ? <ArrowDownRight className="h-6 w-6" /> : actionType === 'Return' ? <ArrowDownLeft className="h-6 w-6" /> : actionType === 'Statement' ? <FileText className="h-6 w-6" /> : <ArrowUpRight className="h-6 w-6" />}
              {actionType === 'Give' ? 'صرف عهدة جديدة لـ' : actionType === 'Return' ? 'رد الرصيد المتبقي من عهدة' : actionType === 'Statement' ? 'كشف حركة عهدة' : 'تسوية مصروفات من عهدة'} ({selectedCustody.name})
            </h2>

            {errorMsg && (
              <div className="bg-red-50 text-red-700 p-3 rounded-lg mb-4 text-sm font-bold flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                {errorMsg}
              </div>
            )}

            {actionType === 'Give' ? (
              <form onSubmit={transferForm.handleSubmit(handleGiveCustody)} className="space-y-4">
                <div className="bg-emerald-50 p-3 rounded-lg mb-4 text-emerald-800 text-sm font-semibold flex gap-2">
                  <CheckCircle2 className="h-5 w-5 flex-none" />
                  سيتم تحويل المبلغ من البنك المختار إلى رصيد عهدة الموظف.
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">صرف من البنك</label>
                  <select {...transferForm.register('sourceAccountId')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-emerald-500">
                    <option value="">-- اختر البنك --</option>
                    {bankAccounts.map(b => <option key={b._id} value={b._id}>{b.name} (متاح: {Number(b.currentBalance).toLocaleString()})</option>)}
                  </select>
                  {transferForm.formState.errors.sourceAccountId && <p className="mt-1 text-xs text-red-600">{transferForm.formState.errors.sourceAccountId.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">المبلغ</label>
                  <input {...transferForm.register('amount')} dir="ltr" className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-emerald-500" placeholder="0.00" />
                  {transferForm.formState.errors.amount && <p className="mt-1 text-xs text-red-600">{transferForm.formState.errors.amount.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">البيان / ملاحظات</label>
                  <input {...transferForm.register('description')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-emerald-500" />
                  {transferForm.formState.errors.description && <p className="mt-1 text-xs text-red-600">{transferForm.formState.errors.description.message}</p>}
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t mt-6">
                  <button type="button" onClick={() => { setSelectedCustody(null); setActionType(null); setErrorMsg(''); }} className="h-11 px-5 rounded-md bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">إلغاء</button>
                  <button type="submit" disabled={transferForm.formState.isSubmitting} className="h-11 px-8 rounded-md bg-emerald-600 font-bold text-white hover:bg-emerald-700 min-w-32">
                    {transferForm.formState.isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : 'تأكيد الصرف'}
                  </button>
                </div>
              </form>
            ) : actionType === 'Statement' ? (
              <div className="mt-4 -mx-2 px-2 pb-6">
                <AccountStatement preselectedAccount={selectedCustody} hideSelector={true} />
              </div>
            ) : actionType === 'Return' ? (
              <form onSubmit={returnForm.handleSubmit(handleReturnCustody)} className="space-y-4">
                <div className="bg-orange-50 p-3 rounded-lg mb-4 text-orange-800 text-sm font-semibold flex gap-2">
                  <AlertTriangle className="h-5 w-5 flex-none" />
                  الرصيد المتاح بعهدة الموظف حالياً: {formatMoney(selectedCustody.currentBalance)}. سيتم نقله للبنك/الخزينة.
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">رد إلى البنك / الخزينة</label>
                  <select {...returnForm.register('destinationAccountId')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-orange-500">
                    <option value="">-- اختر البنك أو الخزينة الرئيسية --</option>
                    {bankAccounts.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
                  </select>
                  {returnForm.formState.errors.destinationAccountId && <p className="mt-1 text-xs text-red-600">{returnForm.formState.errors.destinationAccountId.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">المبلغ المُراد رده</label>
                  <input {...returnForm.register('amount')} dir="ltr" className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-orange-500" placeholder="0.00" />
                  {returnForm.formState.errors.amount && <p className="mt-1 text-xs text-red-600">{returnForm.formState.errors.amount.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">البيان / ملاحظات</label>
                  <input {...returnForm.register('description')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-orange-500" />
                  {returnForm.formState.errors.description && <p className="mt-1 text-xs text-red-600">{returnForm.formState.errors.description.message}</p>}
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t mt-6">
                  <button type="button" onClick={() => { setSelectedCustody(null); setActionType(null); setErrorMsg(''); }} className="h-11 px-5 rounded-md bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">إلغاء</button>
                  <button type="submit" disabled={returnForm.formState.isSubmitting} className="h-11 px-8 rounded-md bg-orange-600 font-bold text-white hover:bg-orange-700 min-w-32">
                    {returnForm.formState.isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : 'تأكيد رد العهدة'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={settleForm.handleSubmit(handleSettleCustody)} className="space-y-4">
                <div className="bg-rose-50 p-3 rounded-lg mb-4 text-rose-800 text-sm font-semibold flex gap-2">
                  <AlertTriangle className="h-5 w-5 flex-none" />
                  الرصيد المتاح للعهدة حالياً: {formatMoney(selectedCustody.currentBalance)}
                </div>
                <div className="max-h-[50vh] overflow-y-auto pr-1 space-y-4">
                  {fields.map((field, index) => (
                    <div key={field.id} className="relative bg-slate-50 border border-slate-200 rounded-xl p-4">
                      {fields.length > 1 && (
                        <button type="button" onClick={() => remove(index)} className="absolute top-3 left-3 p-1.5 text-rose-500 hover:bg-rose-100 rounded-md transition-colors" title="حذف الفاتورة">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      <h4 className="text-xs font-bold text-slate-500 mb-3">فاتورة #{index + 1}</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1.5">المبلغ المصروف</label>
                          <input {...settleForm.register(`invoices.${index}.amount`)} dir="ltr" className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-rose-500" placeholder="0.00" />
                          {settleForm.formState.errors.invoices?.[index]?.amount && <p className="mt-1 text-xs text-red-600">{settleForm.formState.errors.invoices[index].amount.message}</p>}
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1.5">تصنيف المصروف</label>
                          <select {...settleForm.register(`invoices.${index}.category`)} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-rose-500">
                            <option value="مصروفات عامة">مصروفات عامة</option>
                            <option value="مواد وخامات">مواد وخامات البناء</option>
                            <option value="نقل ومواصلات">نقل ومواصلات</option>
                            <option value="أجور عمالة">أجور يوميات عمال</option>
                            <option value="بوفيه وضيافة">بوفيه وضيافة</option>
                            <option value="إيجارات معدات">إيجارات معدات</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1.5">وصف المصروفات بالتفصيل</label>
                        <input {...settleForm.register(`invoices.${index}.description`)} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-rose-500" />
                        {settleForm.formState.errors.invoices?.[index]?.description && <p className="mt-1 text-xs text-red-600">{settleForm.formState.errors.invoices[index].description.message}</p>}
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => append({ amount: '', description: '', category: 'مصروفات عامة' })}
                  className="flex w-full h-11 items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 text-sm font-bold text-slate-600 hover:bg-slate-50 hover:text-indigo-600 hover:border-indigo-300 transition-colors"
                >
                  <Plus className="h-4 w-4" /> إرفاق فاتورة أخرى في نفس التسوية
                </button>
                <div className="flex justify-end gap-3 pt-4 border-t mt-6">
                  <button type="button" onClick={() => { setSelectedCustody(null); setActionType(null); setErrorMsg(''); }} className="h-11 px-5 rounded-md bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">إلغاء</button>
                  <button type="submit" disabled={settleForm.formState.isSubmitting} className="h-11 px-8 rounded-md bg-rose-600 font-bold text-white hover:bg-rose-700 min-w-32">
                    {settleForm.formState.isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : 'تأكيد التسوية خصماً من العهدة'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Tabs + Project Filter */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="flex bg-slate-100 p-1 rounded-lg w-max">
          <button 
            onClick={() => { setActiveTab('Engineer'); setShowNewAccountForm(false); setProjectFilter('__all__'); }}
            className={`flex items-center gap-2 px-6 py-2.5 text-sm font-bold rounded-md transition-all ${activeTab === 'Engineer' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <UserCog className="h-4 w-4" /> عهد المهندسين والموظفين
          </button>
          <button 
            onClick={() => { setActiveTab('Vault'); setShowNewAccountForm(false); setProjectFilter('__all__'); }}
            className={`flex items-center gap-2 px-6 py-2.5 text-sm font-bold rounded-md transition-all ${activeTab === 'Vault' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Landmark className="h-4 w-4" /> الخزائن الفرعية في المواقع
          </button>
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <select value={projectFilter} onChange={e => setProjectFilter(e.target.value)} className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 min-w-[200px]">
            <option value="__all__">كل المشاريع</option>
            {mergedProjects.map(p => <option key={p} value={p}>{p}</option>)}
            <option value="">بدون مشروع</option>
          </select>
          <button onClick={() => setShowProjectManager(!showProjectManager)} className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-bold text-indigo-600 hover:bg-indigo-50 transition-colors" title="إدارة المشاريع">
            <FolderKanban className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Project Manager */}
      {showProjectManager && (
        <div className="rounded-xl border border-indigo-100 bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-indigo-900 flex items-center gap-2"><FolderKanban className="h-4 w-4" /> إدارة المشاريع</h3>
          <div className="flex gap-2">
            <input value={newProjectName} onChange={e => setNewProjectName(e.target.value)} placeholder="اسم المشروع الجديد" className="h-10 flex-1 rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500" />
            <button onClick={() => { addProject(newProjectName); setNewProjectName(''); }} disabled={!newProjectName.trim()} className="h-10 px-5 rounded-md bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 disabled:opacity-40">
              <Plus className="h-4 w-4" />
            </button>
          </div>
          {mergedProjects.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {dbProjects.map(p => (
                <span key={p._id} className="inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg text-xs font-bold">
                  <FolderKanban className="h-3 w-3" /> {p.name}
                  <button onClick={() => setConfirmDelete({ id: p._id, name: p.name })} className="text-rose-400 hover:text-rose-600 mr-1"><X className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">لم يتم إضافة مشاريع بعد.</p>
          )}
        </div>
      )}

      {/* List — grouped by project */}
      {accountsStatus === 'loading' ? (
        <div className="py-20 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-indigo-600" /></div>
      ) : custodyAccounts.length === 0 ? (
        <div className="py-20 text-center text-slate-500 font-medium">لا توجد عهد مسجلة في هذا القسم.</div>
      ) : (
        groupedAccounts.map(([projectName, projectAccounts]) => {
          const projectTotal = projectAccounts.reduce((sum, a) => sum + Number(a.currentBalance || 0), 0);
          return (
          <div key={projectName} className="space-y-4">
            {/* Project Header */}
            <div className="flex items-center justify-between bg-gradient-to-l from-indigo-50/80 to-transparent border-r-4 border-indigo-500 rounded-lg px-5 py-3">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-800">{projectName}</h2>
                <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold">{projectAccounts.length} عهدة</span>
              </div>
              <div className="text-sm font-bold text-slate-600">إجمالي الأرصدة: <span className="text-indigo-700 font-black" dir="ltr">{formatMoney(projectTotal)}</span></div>
            </div>
            {/* Project Cards */}
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {projectAccounts.map((account) => {
              const isLowBalance = account.lowBalanceThreshold > 0 && account.currentBalance < account.lowBalanceThreshold;
              return (
              <div key={account._id} className={`bg-white rounded-2xl border ${isLowBalance ? 'border-rose-300 shadow-rose-100' : 'border-slate-200'} p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group`}>
                <div className={`absolute top-0 right-0 w-1.5 h-full ${isLowBalance ? 'bg-rose-500' : 'bg-slate-200 group-hover:bg-indigo-500'} transition-colors`}></div>
                {isLowBalance && (
                  <div className="absolute top-0 left-0 bg-rose-500 text-white text-[10px] font-bold px-3 py-1 rounded-br-lg flex items-center gap-1 shadow-sm">
                    <AlertTriangle className="h-3 w-3" /> خطر التوقف (أقل من {account.lowBalanceThreshold})
                  </div>
                )}
                <h3 className="font-bold text-lg text-slate-900 mb-1">{account.name}</h3>
                <p className="text-xs text-slate-500 mb-4 bg-slate-50 inline-block px-2 py-1 rounded">كود: {account.code}</p>
                <div className={`p-4 rounded-xl border mb-5 ${isLowBalance ? 'bg-rose-50 border-rose-100' : 'bg-slate-50 border-slate-100'}`}>
                  <p className={`text-xs font-bold mb-1 ${isLowBalance ? 'text-rose-600' : 'text-slate-500'}`}>الرصيد المتبقي بالعهدة</p>
                  <div className={`text-2xl font-black tabular-nums ${isLowBalance ? 'text-rose-700' : 'text-slate-900'}`} dir="ltr">{formatMoney(account.currentBalance)}</div>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                  <button onClick={() => { setSelectedCustody(account); setActionType('Give'); }} className="col-span-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-600 hover:text-white transition-colors">
                    <ArrowDownRight className="h-4 w-4" /> صرف عهدة
                  </button>
                  <button onClick={() => { setSelectedCustody(account); setActionType('Settle'); }} className="col-span-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold bg-rose-50 text-rose-700 rounded-lg hover:bg-rose-600 hover:text-white transition-colors">
                    <ArrowUpRight className="h-4 w-4" /> تسوية فواتير
                  </button>
                  <button onClick={() => { setSelectedCustody(account); setActionType('Statement'); }} className="col-span-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-600 hover:text-white transition-colors">
                    <FileText className="h-4 w-4" /> كشف حساب
                  </button>
                  <button onClick={() => { setSelectedCustody(account); setActionType('Return'); returnForm.reset({ destinationAccountId: '', amount: account.currentBalance > 0 ? account.currentBalance.toString() : '', description: 'رد متبقي العهدة' }); }} className="col-span-2 lg:col-span-3 w-2/3 mx-auto flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold bg-orange-50 text-orange-600 rounded-lg hover:bg-orange-600 hover:text-white transition-colors">
                    <ArrowDownLeft className="h-4 w-4" /> رد الرصيد
                  </button>
                </div>
              </div>
              );
            })}
            </div>
          </div>
          );
        })
      )}
    </section>
  );
}
