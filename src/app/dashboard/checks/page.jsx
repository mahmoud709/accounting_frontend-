'use client';

import { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchChecks, createCheck, clearCheck, bounceCheck, deleteCheck } from '@/store/slices/checkSlice';
import { fetchAccounts } from '@/store/slices/accountSlice';
import { fetchContacts } from '@/store/slices/contactSlice';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BookText, CheckCircle2, AlertTriangle, Search, Loader2, Plus, CalendarClock, Clock, Check as CheckIcon, XCircle, Trash2 } from 'lucide-react';

const formatMoney = (val) => new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' }).format(Number(val || 0));
const formatDate = (dateString) => dateString ? new Date(dateString).toLocaleDateString('ar-EG', { year: 'numeric', month: 'numeric', day: 'numeric' }) : '';
const isPastDue = (dateString) => new Date(dateString) < new Date(new Date().setHours(0,0,0,0));
const isDueTodayOrTomorrow = (dateString) => {
  const diff = new Date(dateString).setHours(0,0,0,0) - new Date().setHours(0,0,0,0);
  return diff >= 0 && diff <= 86400000;
};

const checkSchema = z.object({
  checkNumber: z.string().trim().min(1, 'رقم الشيك مطلوب'),
  bankName: z.string().trim().min(2, 'اسم البنك مطلوب'),
  amount: z.string().trim().regex(/^\d+(\.\d{1,4})?$/, 'مبلغ غير صالح').refine((val) => Number(val) > 0, 'يجب أن يكون أكبر من صفر'),
  type: z.enum(['Receivable', 'Payable']),
  dueDate: z.string().min(1, 'تاريخ الاستحقاق مطلوب'),
  contactId: z.string().optional(),
  contactNameFallback: z.string().optional(),
  linkedAccount: z.string().min(1, 'حساب الإيداع/السحب مطلوب'),
  description: z.string().optional(),
});

export default function ChecksPage() {
  const dispatch = useDispatch();
  
  const { checks, status } = useSelector((state) => state.checks);
  const { accounts } = useSelector((state) => state.accounts);
  const { contacts } = useSelector((state) => state.contacts);

  const [activeTab, setActiveTab] = useState('Receivable'); // 'Receivable' or 'Payable'
  const [activeStatus, setActiveStatus] = useState('Pending'); // 'Pending', 'Cleared', 'Bounced'
  const [showForm, setShowForm] = useState(false);
  const [deficitConfirmation, setDeficitConfirmation] = useState({ isOpen: false, message: '', payload: null });
  const [isCheckSubmitting, setIsCheckSubmitting] = useState(false);

  useEffect(() => {
    dispatch(fetchChecks());
    dispatch(fetchAccounts({ limit: 100 }));
    dispatch(fetchContacts());
  }, [dispatch]);

  const bankAccounts = useMemo(() => accounts.filter(a => a.type === 'Bank'), [accounts]);

  const filteredChecks = useMemo(() => {
    return checks.filter(c => c.type === activeTab && c.status === activeStatus);
  }, [checks, activeTab, activeStatus]);

  const { register, handleSubmit, reset, formState: { isSubmitting }, setValue, watch } = useForm({
    resolver: zodResolver(checkSchema),
    defaultValues: { type: 'Receivable' }
  });

  const onSubmit = async (data) => {
    try {
      setIsCheckSubmitting(true);
      const result = await dispatch(createCheck(data)).unwrap();
      reset();
      setShowForm(false);
      if (result.warning) alert(result.warning);
      else alert('تم إضافة الشيك بنجاح.');
    } catch (error) {
      if (error.isDeficitWarning) {
        setDeficitConfirmation({ isOpen: true, message: error.message, payload: data });
      } else {
        alert(error.message || 'فشل إضافة الشيك.');
      }
    } finally {
      setIsCheckSubmitting(false);
    }
  };

  const confirmDeficitCreation = async () => {
    try {
      setIsCheckSubmitting(true);
      const result = await dispatch(createCheck({ ...deficitConfirmation.payload, force: true })).unwrap();
      reset();
      setShowForm(false);
      setDeficitConfirmation({ isOpen: false, message: '', payload: null });
      alert(result.warning || 'تم حفظ الشيك وتنبيه العجز.');
    } catch (forceErr) {
      alert(forceErr.message || 'فشل إضافة الشيك.');
    } finally {
      setIsCheckSubmitting(false);
    }
  };

  const handleClear = async (id) => {
    if (confirm('هل أنت متأكد من تحصيل هذا الشيك؟ سيتم تسجيل حركة مالية حقيقية في البنك المربوط.')) {
      await dispatch(clearCheck(id)).unwrap();
      dispatch(fetchAccounts({ limit: 100 })); // Refresh bank balances
    }
  };

  const handleBounce = async (id) => {
    if (confirm('هل أنت متأكد من رفض هذا الشيك؟')) {
      await dispatch(bounceCheck(id)).unwrap();
    }
  };

  const handleDelete = async (id) => {
    if (confirm('حذف هذا الشيك نهائياً؟')) {
      await dispatch(deleteCheck(id)).unwrap();
    }
  };

  return (
    <section className="mx-auto max-w-7xl space-y-5 pb-10" dir="rtl">
      {/* Header */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:flex-row">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
            <BookText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">محفظة الشيكات والأوراق التجارية</h1>
            <p className="text-sm text-slate-500">إدارة شيكات القبض (شيكات لنا) وشيكات الدفع (شيكات علينا) ومتابعة التحصيل.</p>
          </div>
        </div>
        <button 
          onClick={() => { setShowForm(!showForm); setValue('type', activeTab); }} 
          className="flex h-10 items-center justify-center gap-2 rounded-md bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" /> إضافة شيك جديد
        </button>
      </div>

      {/* Quick Add Form */}
      {showForm && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm animate-in fade-in slide-in-from-top-4">
          <h2 className="mb-4 text-base font-bold text-slate-900 border-b pb-2">
            تسجيل شيك جديد ({activeTab === 'Receivable' ? 'شيك قبض - شيك وارد لنا' : 'شيك دفع - شيك صادر منّا'})
          </h2>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-4">
              <input {...register('checkNumber')} placeholder="رقم الشيك" className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
              <input {...register('bankName')} placeholder="اسم البنك (المسحوب عليه)" className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
              <input {...register('amount')} placeholder="مبلغ الشيك" dir="ltr" className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
              <div className="relative">
                <label className="text-xs text-slate-500 absolute -top-2 right-2 bg-white px-1">تاريخ الاستحقاق</label>
                <input type="date" {...register('dueDate')} className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
              </div>
            </div>
            
            <div className="grid gap-4 md:grid-cols-3">
              <select {...register('contactId')} className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500">
                <option value="">-- {activeTab === 'Receivable' ? 'وارد من عميل/مستفيد' : 'صادر إلى مقاول/مستفيد'} (اختياري) --</option>
                {contacts.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>

              <select {...register('linkedAccount')} className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500">
                <option value="">-- البنك الذي سيتم {activeTab === 'Receivable' ? 'الإيداع فيه' : 'السحب منه'} --</option>
                {bankAccounts.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
              </select>

              <input {...register('description')} placeholder="بيان / ملاحظات إضافية" className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="h-10 rounded-md bg-slate-100 px-4 text-sm font-bold text-slate-600 hover:bg-slate-200">إلغاء</button>
              <button type="submit" disabled={isSubmitting} className="h-10 rounded-md bg-indigo-600 px-6 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center">
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'حفظ الشيك'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex bg-slate-100 p-1 rounded-lg w-full md:w-auto">
          <button 
            onClick={() => { setActiveTab('Receivable'); setShowForm(false); }}
            className={`flex-1 md:w-40 py-2 text-sm font-bold rounded-md transition-all ${activeTab === 'Receivable' ? 'bg-white text-emerald-700 shadow' : 'text-slate-500 hover:text-slate-700'}`}
          >
            شيكات قبض (لنا)
          </button>
          <button 
            onClick={() => { setActiveTab('Payable'); setShowForm(false); }}
            className={`flex-1 md:w-40 py-2 text-sm font-bold rounded-md transition-all ${activeTab === 'Payable' ? 'bg-white text-red-600 shadow' : 'text-slate-500 hover:text-slate-700'}`}
          >
            شيكات دفع (علينا)
          </button>
        </div>

        <div className="flex bg-slate-50 p-1 rounded-lg border border-slate-200 w-full md:w-auto">
          <button onClick={() => setActiveStatus('Pending')} className={`flex-1 md:w-32 py-1.5 text-xs font-bold rounded transition-all ${activeStatus === 'Pending' ? 'bg-orange-100 text-orange-800' : 'text-slate-500 hover:bg-slate-100'}`}>قيد الانتظار</button>
          <button onClick={() => setActiveStatus('Cleared')} className={`flex-1 md:w-32 py-1.5 text-xs font-bold rounded transition-all ${activeStatus === 'Cleared' ? 'bg-emerald-100 text-emerald-800' : 'text-slate-500 hover:bg-slate-100'}`}>مُحصّل</button>
          <button onClick={() => setActiveStatus('Bounced')} className={`flex-1 md:w-32 py-1.5 text-xs font-bold rounded transition-all ${activeStatus === 'Bounced' ? 'bg-red-100 text-red-800' : 'text-slate-500 hover:bg-slate-100'}`}>مرفوض</button>
        </div>
      </div>

      {/* List */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="px-5 py-3">رقم الشيك / البنك</th>
                <th className="px-5 py-3">تاريخ الاستحقاق</th>
                <th className="px-5 py-3">الجهة / الملاحظات</th>
                <th className="px-5 py-3">البنك المرتبط (لتسوية الرصيد)</th>
                <th className="px-5 py-3" dir="ltr">المبلغ</th>
                {activeStatus === 'Pending' && <th className="px-5 py-3 text-center">إجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {status === 'loading' ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-indigo-600" /></td></tr>
              ) : filteredChecks.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-500 font-medium">لا توجد شيكات مطابقة للبحث.</td></tr>
              ) : (
                filteredChecks.map((check) => {
                  const pastDue = isPastDue(check.dueDate);
                  const dueSoon = isDueTodayOrTomorrow(check.dueDate);
                  return (
                    <tr key={check._id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-bold text-slate-900">{check.checkNumber}</div>
                        <div className="text-xs text-slate-500 mt-1">{check.bankName}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold ${
                          activeStatus !== 'Pending' ? 'bg-slate-100 text-slate-600' :
                          pastDue ? 'bg-red-100 text-red-700 border border-red-200' : 
                          dueSoon ? 'bg-orange-100 text-orange-700 border border-orange-200 animate-pulse' : 
                          'bg-slate-100 text-slate-700'
                        }`}>
                          <CalendarClock className="h-3.5 w-3.5" />
                          <span dir="ltr">{formatDate(check.dueDate)}</span>
                        </div>
                        {activeStatus === 'Pending' && (pastDue ? <div className="text-[10px] text-red-600 font-black mt-1">تجاوز ميعاد الاستحقاق!</div> : dueSoon ? <div className="text-[10px] text-orange-600 font-black mt-1">يُستحق خلال 24 ساعة!</div> : null)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-bold text-indigo-700">{check.contact?.name || check.contactNameFallback || '-'}</div>
                        <div className="text-xs text-slate-500 mt-1 max-w-[200px] truncate" title={check.description}>{check.description || 'بدون بيان'}</div>
                      </td>
                      <td className="px-5 py-4 text-slate-600 font-medium">{check.linkedAccount?.name || '-'}</td>
                      <td className="px-5 py-4 font-black tabular-nums text-lg text-slate-900" dir="ltr">{formatMoney(check.amount)}</td>
                      
                      {activeStatus === 'Pending' && (
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => handleClear(check._id)} title="تحصيل الشيك (سيتم إنشاء حركة مالية)" className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-colors">
                              <CheckIcon className="h-4 w-4" />
                            </button>
                            <button onClick={() => handleBounce(check._id)} title="رفض الشيك" className="flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition-colors">
                              <XCircle className="h-4 w-4" />
                            </button>
                            <button onClick={() => handleDelete(check._id)} title="حذف القيد نهائياً" className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deficit Warning Modal */}
      {deficitConfirmation.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-in zoom-in-95">
            <div className="bg-rose-50 p-6 flex flex-col items-center text-center border-b border-rose-100">
              <div className="h-16 w-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mb-4 shadow-sm">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold text-rose-900 mb-2">تحذير: عجز نقدي متوقع!</h3>
              <p className="text-sm text-rose-700 font-medium leading-relaxed">{deficitConfirmation.message}</p>
            </div>
            <div className="p-6 bg-slate-50 flex gap-3">
              <button 
                onClick={() => setDeficitConfirmation({ isOpen: false, message: '', payload: null })}
                className="flex-1 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold hover:bg-slate-100 transition-colors"
                disabled={isCheckSubmitting}
              >
                تراجع وإلغاء
              </button>
              <button 
                onClick={confirmDeficitCreation}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-bold shadow-md shadow-rose-200 hover:bg-rose-700 hover:shadow-lg transition-all flex justify-center items-center gap-2"
                disabled={isCheckSubmitting}
              >
                {isCheckSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : 'إصدار الشيك على أي حال'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
