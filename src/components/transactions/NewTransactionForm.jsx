'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, ArrowDownRight, ArrowRightLeft, ArrowUpRight, CheckCircle2, Loader2, SendHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { z } from 'zod';
import { fetchAccounts } from '@/store/slices/accountSlice';
import { clearTransactionError, submitTransaction } from '@/store/slices/transactionSlice';
import { fetchContacts, createContact } from '@/store/slices/contactSlice';
import { createCheck } from '@/store/slices/checkSlice';
import { useRouter } from 'next/navigation';

// === Schemas ===
const moneySchema = z.string().trim().regex(/^\d+(\.\d{1,4})?$/, 'مبلغ غير صالح').refine((val) => Number(val) > 0, 'يجب أن يكون أكبر من صفر');

const depositWithdrawSchema = z.object({
  accountId: z.string().trim().min(1, 'الحساب مطلوب'),
  amount: moneySchema,
  paymentMethod: z.enum(['Cash', 'Bank_Transfer', 'Check']).default('Cash'),
  description: z.string().trim().min(3, 'البيان مطلوب'),
  category: z.string().optional(),
  contactName: z.string().trim().optional(),
  checkNumber: z.string().optional(),
  bankName: z.string().optional(),
  dueDate: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.paymentMethod === 'Check') {
    if (!data.checkNumber?.trim()) ctx.addIssue({ code: 'custom', path: ['checkNumber'], message: 'رقم الشيك مطلوب' });
    if (!data.dueDate?.trim()) ctx.addIssue({ code: 'custom', path: ['dueDate'], message: 'تاريخ الاستحقاق مطلوب' });
  }
});

const transferSchema = z.object({
  sourceAccountId: z.string().trim().min(1, 'المصدر مطلوب'),
  destinationAccountId: z.string().trim().min(1, 'الوجهة مطلوبة'),
  amount: moneySchema,
  description: z.string().trim().optional(),
}).superRefine((data, ctx) => {
  if (data.sourceAccountId === data.destinationAccountId) {
    ctx.addIssue({ code: 'custom', path: ['destinationAccountId'], message: 'لا يمكن التحويل لنفس الحساب' });
  }
});

export default function NewTransactionForm() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { accounts } = useSelector((state) => state.accounts);
  const { contacts } = useSelector((state) => state.contacts);
  const { submitStatus, transactionError } = useSelector((state) => state.transactions);

  const [activeTab, setActiveTab] = useState('Deposit'); // 'Deposit', 'Withdrawal', 'Transfer'
  const [localError, setLocalError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [warningMsg, setWarningMsg] = useState('');
  const [isCheckSubmitting, setIsCheckSubmitting] = useState(false);
  const [deficitConfirmation, setDeficitConfirmation] = useState({ isOpen: false, message: '', payload: null });

  // Forms
  const depositForm = useForm({ resolver: zodResolver(depositWithdrawSchema), defaultValues: { accountId: '', amount: '', paymentMethod: 'Cash', description: '', contactName: '', checkNumber: '', bankName: '', dueDate: '' } });
  const withdrawForm = useForm({ resolver: zodResolver(depositWithdrawSchema), defaultValues: { accountId: '', amount: '', paymentMethod: 'Cash', description: '', category: 'مصروفات عامة', contactName: '', checkNumber: '', bankName: '', dueDate: '' } });
  const transferForm = useForm({ resolver: zodResolver(transferSchema), defaultValues: { sourceAccountId: '', destinationAccountId: '', amount: '', description: '' } });

  const depPaymentMethod = depositForm.watch('paymentMethod');
  const withPaymentMethod = withdrawForm.watch('paymentMethod');

  useEffect(() => {
    dispatch(fetchAccounts({ limit: 100 }));
    dispatch(fetchContacts());
  }, [dispatch]);

  const bankAccounts = accounts.filter(a => a.type === 'Bank');

  // Unified Handler
  const onSubmit = async (values) => {
    setLocalError('');
    setSuccessMsg('');
    setWarningMsg('');
    dispatch(clearTransactionError());

    try {
      let finalContactId = null;

      if (activeTab === 'Deposit' || activeTab === 'Withdrawal') {
        if (values.contactName) {
          const existing = contacts.find(c => c.name === values.contactName);
          if (existing) {
            finalContactId = existing._id;
          } else {
            const newContact = await dispatch(createContact({ name: values.contactName, type: activeTab === 'Deposit' ? 'Client' : 'Supplier' })).unwrap();
            finalContactId = newContact._id;
          }
        }

        if (values.paymentMethod === 'Check') {
          setIsCheckSubmitting(true);
          const checkPayload = {
            type: activeTab === 'Deposit' ? 'Receivable' : 'Payable',
            checkNumber: values.checkNumber,
            bankName: values.bankName,
            dueDate: values.dueDate,
            amount: values.amount,
            contactId: finalContactId,
            linkedAccount: values.accountId,
            description: values.description,
          };

          try {
            const result = await dispatch(createCheck(checkPayload)).unwrap();
            setIsCheckSubmitting(false);
            if (result.warning) setWarningMsg(result.warning);
            setSuccessMsg('تم حفظ الشيك في المحفظة بنجاح (قيد الانتظار)!');
          } catch (err) {
            if (err.isDeficitWarning) {
              setDeficitConfirmation({ isOpen: true, message: err.message, payload: checkPayload });
              return; // Stop here, wait for modal confirmation
            } else {
              throw err; // Standard error
            }
          }
        } else {
          const finalDescription = activeTab === 'Withdrawal' && values.category ? `[${values.category}] ${values.description}` : values.description;
          const transactionPayload = {
            transactionType: activeTab,
            amount: values.amount,
            paymentMethod: values.paymentMethod,
            description: finalDescription,
            contactId: finalContactId,
            sourceAccount: activeTab === 'Withdrawal' ? values.accountId : null,
            destinationAccount: activeTab === 'Deposit' ? values.accountId : null,
          };
          await dispatch(submitTransaction(transactionPayload)).unwrap();
          setSuccessMsg('تم حفظ القيد وتحديث الرصيد بنجاح!');
        }
      } else {
        // Transfer
        const transactionPayload = {
          transactionType: 'Transfer',
          sourceAccount: values.sourceAccountId,
          destinationAccount: values.destinationAccountId,
          amount: values.amount,
          paymentMethod: 'Bank_Transfer',
          description: values.description,
        };
        await dispatch(submitTransaction(transactionPayload)).unwrap();
        setSuccessMsg('تم تنفيذ التحويل بنجاح!');
      }
      
      depositForm.reset();
      withdrawForm.reset();
      transferForm.reset();
      
      if (!deficitConfirmation.isOpen) {
        setTimeout(() => {
          router.push(values.paymentMethod === 'Check' ? '/dashboard/checks' : '/dashboard');
        }, 2000);
      }
      
    } catch (err) {
      setIsCheckSubmitting(false);
      setLocalError(typeof err === 'string' ? err : err.message || 'فشل حفظ القيد');
    }
  };

  const confirmDeficitCreation = async () => {
    setLocalError('');
    try {
      setIsCheckSubmitting(true);
      const result = await dispatch(createCheck({ ...deficitConfirmation.payload, force: true })).unwrap();
      setWarningMsg(result.warning || 'تم تسجيل تحذير عجز نقدي في السجلات.');
      setSuccessMsg('تم حفظ الشيك في المحفظة بنجاح (قيد الانتظار)!');
      setDeficitConfirmation({ isOpen: false, message: '', payload: null });
      depositForm.reset();
      withdrawForm.reset();
      setTimeout(() => router.push('/dashboard/checks'), 2000);
    } catch (err) {
      setLocalError(err.message || 'فشل إضافة الشيك المالي');
    } finally {
      setIsCheckSubmitting(false);
    }
  };

  const isSubmitting = submitStatus === 'loading' || isCheckSubmitting;

  const renderCheckFields = (form) => (
    <div className="col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-5 bg-orange-50 p-4 rounded-lg border border-orange-100">
      <div className="md:col-span-3">
        <p className="text-xs font-bold text-orange-800 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" /> إضافة الشيك ستجعله في حالة (قيد الانتظار) بمحفظة الشيكات ولن يؤثر على رصيد البنك الآن.
        </p>
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1.5">رقم الشيك</label>
        <input type="text" {...form.register('checkNumber')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500" dir="ltr" />
        {form.formState.errors.checkNumber && <p className="mt-1 text-xs text-red-600">{form.formState.errors.checkNumber.message}</p>}
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1.5">تاريخ الاستحقاق</label>
        <input type="date" {...form.register('dueDate')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500" dir="ltr" />
        {form.formState.errors.dueDate && <p className="mt-1 text-xs text-red-600">{form.formState.errors.dueDate.message}</p>}
      </div>
    </div>
  );

  return (
    <div className="w-full" dir="rtl">
      {/* Tabs */}
      <div className="flex rounded-lg bg-slate-100 p-1 mb-8">
        <button
          onClick={() => { setActiveTab('Deposit'); setLocalError(''); setSuccessMsg(''); setWarningMsg(''); }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold rounded-md transition-all ${activeTab === 'Deposit' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          <ArrowDownRight className="h-4 w-4" /> سند قبض (إيداع)
        </button>
        <button
          onClick={() => { setActiveTab('Withdrawal'); setLocalError(''); setSuccessMsg(''); setWarningMsg(''); }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold rounded-md transition-all ${activeTab === 'Withdrawal' ? 'bg-white text-rose-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          <ArrowUpRight className="h-4 w-4" /> سند صرف (سحب/مصروف)
        </button>
        <button
          onClick={() => { setActiveTab('Transfer'); setLocalError(''); setSuccessMsg(''); setWarningMsg(''); }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold rounded-md transition-all ${activeTab === 'Transfer' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          <ArrowRightLeft className="h-4 w-4" /> تحويل أرصدة
        </button>
      </div>

      {(localError || transactionError) && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 text-red-700 text-sm font-bold">
          {localError || (typeof transactionError === 'string' ? transactionError : transactionError?.message || 'حدث خطأ غير معروف')}
        </div>
      )}

      {successMsg && (
        <div className="mb-6 p-4 rounded-lg bg-emerald-50 text-emerald-700 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5" /> {successMsg}
        </div>
      )}

      {warningMsg && (
        <div className="mb-6 p-4 rounded-lg bg-orange-50 text-orange-800 border border-orange-200 text-sm font-bold flex items-center gap-2">
          <AlertTriangle className="h-5 w-5" /> {warningMsg}
        </div>
      )}

      {/* Deposit Form */}
      {activeTab === 'Deposit' && (
        <form onSubmit={depositForm.handleSubmit(onSubmit)} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">إلى الحساب (إيداع في)</label>
              <select {...depositForm.register('accountId')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500">
                <option value="">-- اختر البنك --</option>
                {bankAccounts.map(a => <option key={a._id} value={a._id}>{a.name}</option>)}
              </select>
              {depositForm.formState.errors.accountId && <p className="mt-1 text-xs text-red-600">{depositForm.formState.errors.accountId.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">المبلغ</label>
              <input type="text" {...depositForm.register('amount')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500" dir="ltr" placeholder="0.00" />
              {depositForm.formState.errors.amount && <p className="mt-1 text-xs text-red-600">{depositForm.formState.errors.amount.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">طريقة القبض</label>
              <select {...depositForm.register('paymentMethod')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500">
                <option value="Cash">نقدي</option>
                <option value="Bank_Transfer">تحويل بنكي</option>
                <option value="Check">شيك (شيك قبض)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">الجهة (عميل / مستلم منه)</label>
              <input type="text" list="contacts-list" {...depositForm.register('contactName')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500" placeholder="اكتب اسم العميل (اختياري)" />
            </div>

            {depPaymentMethod === 'Check' && renderCheckFields(depositForm)}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">البيان</label>
            <input type="text" {...depositForm.register('description')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500" />
            {depositForm.formState.errors.description && <p className="mt-1 text-xs text-red-600">{depositForm.formState.errors.description.message}</p>}
          </div>
          <button disabled={isSubmitting} type="submit" className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md font-bold transition flex justify-center items-center gap-2">
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <><ArrowDownRight className="h-5 w-5" /> حفظ سند القبض</>}
          </button>
        </form>
      )}

      {/* Withdrawal Form */}
      {activeTab === 'Withdrawal' && (
        <form onSubmit={withdrawForm.handleSubmit(onSubmit)} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">من الحساب (سحب من)</label>
              <select {...withdrawForm.register('accountId')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500">
                <option value="">-- اختر البنك --</option>
                {bankAccounts.map(a => <option key={a._id} value={a._id}>{a.name}</option>)}
              </select>
              {withdrawForm.formState.errors.accountId && <p className="mt-1 text-xs text-red-600">{withdrawForm.formState.errors.accountId.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">المبلغ</label>
              <input type="text" {...withdrawForm.register('amount')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500" dir="ltr" placeholder="0.00" />
              {withdrawForm.formState.errors.amount && <p className="mt-1 text-xs text-red-600">{withdrawForm.formState.errors.amount.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">طريقة الدفع</label>
              <select {...withdrawForm.register('paymentMethod')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500">
                <option value="Cash">نقدي</option>
                <option value="Bank_Transfer">تحويل بنكي</option>
                <option value="Check">شيك (شيك دفع)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">الجهة (مورد / مقاول / مستفيد)</label>
              <input type="text" list="contacts-list" {...withdrawForm.register('contactName')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500" placeholder="اكتب اسم المستفيد (اختياري)" />
            </div>

            {withPaymentMethod === 'Check' && renderCheckFields(withdrawForm)}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">تصنيف المصروف</label>
              <select {...withdrawForm.register('category')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500">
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
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">البيان / الوصف التفصيلي</label>
            <input type="text" {...withdrawForm.register('description')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500" />
            {withdrawForm.formState.errors.description && <p className="mt-1 text-xs text-red-600">{withdrawForm.formState.errors.description.message}</p>}
          </div>
          <button disabled={isSubmitting} type="submit" className="w-full h-11 bg-rose-600 hover:bg-rose-700 text-white rounded-md font-bold transition flex justify-center items-center gap-2">
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <><ArrowUpRight className="h-5 w-5" /> حفظ سند الصرف</>}
          </button>
        </form>
      )}

      {/* Transfer Form */}
      {activeTab === 'Transfer' && (
        <form onSubmit={transferForm.handleSubmit(onSubmit)} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">من حساب (المصدر)</label>
              <select {...transferForm.register('sourceAccountId')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500">
                <option value="">-- اختر البنك --</option>
                {bankAccounts.map(a => <option key={a._id} value={a._id}>{a.name}</option>)}
              </select>
              {transferForm.formState.errors.sourceAccountId && <p className="mt-1 text-xs text-red-600">{transferForm.formState.errors.sourceAccountId.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">إلى حساب (الوجهة)</label>
              <select {...transferForm.register('destinationAccountId')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500">
                <option value="">-- اختر البنك --</option>
                {bankAccounts.map(a => <option key={a._id} value={a._id}>{a.name}</option>)}
              </select>
              {transferForm.formState.errors.destinationAccountId && <p className="mt-1 text-xs text-red-600">{transferForm.formState.errors.destinationAccountId.message}</p>}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">المبلغ</label>
            <input type="text" {...transferForm.register('amount')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" dir="ltr" placeholder="0.00" />
            {transferForm.formState.errors.amount && <p className="mt-1 text-xs text-red-600">{transferForm.formState.errors.amount.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">البيان</label>
            <input type="text" {...transferForm.register('description')} className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" />
          </div>
          <button disabled={isSubmitting} type="submit" className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-bold transition flex justify-center items-center gap-2">
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <><SendHorizontal className="h-5 w-5" /> تنفيذ التحويل</>}
          </button>
        </form>
      )}

      {/* Datalist for Contacts Autocomplete */}
      <datalist id="contacts-list">
        {contacts.map((contact) => (
          <option key={contact._id} value={contact.name} />
        ))}
      </datalist>

      {/* Datalist for Banks Autocomplete */}
      <datalist id="banks-list">
        {bankAccounts.map((bank) => (
          <option key={bank._id} value={bank.name} />
        ))}
      </datalist>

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
                onClick={() => { setDeficitConfirmation({ isOpen: false, message: '', payload: null }); setIsCheckSubmitting(false); }}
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
    </div>
  );
}
