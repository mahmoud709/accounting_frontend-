'use client';

import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchContacts } from '@/store/slices/contactSlice';
import { fetchLedger } from '@/store/slices/transactionSlice';
import { Users, Search, Loader2, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import PrintReportWrapper from '@/components/reporting/PrintReportWrapper';

// Formatting helpers
const formatMoney = (val) => new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' }).format(Number(val || 0));
const formatDate = (dateString) => dateString ? new Date(dateString).toLocaleString('ar-EG', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

export default function ContactsStatementPage() {
  const dispatch = useDispatch();
  
  const { contacts, status: contactsStatus } = useSelector((state) => state.contacts);
  const { ledger, ledgerStatus } = useSelector((state) => state.transactions);

  const [selectedContactId, setSelectedContactId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Fetch initial data
  useEffect(() => {
    dispatch(fetchContacts());
  }, [dispatch]);

  // Fetch ledger when filters change
  useEffect(() => {
    if (selectedContactId) {
      dispatch(fetchLedger({ limit: 1000, contactId: selectedContactId, fromDate, toDate }));
    }
  }, [dispatch, selectedContactId, fromDate, toDate]);

  const selectedContact = useMemo(() => {
    return contacts.find(c => c._id === selectedContactId) || null;
  }, [contacts, selectedContactId]);

  // Calculate totals for the selected contact
  const totals = useMemo(() => {
    if (!selectedContactId || !ledger) return { given: 0, taken: 0, net: 0 };
    
    let given = 0; // Money the contact gave us (Deposit to bank)
    let taken = 0; // Money the contact took from us (Withdrawal from bank)

    ledger.forEach(txn => {
      // Ensure this transaction is actually linked to the selected contact
      if (txn.contact?._id === selectedContactId || txn.contact === selectedContactId) {
        if (txn.transactionType === 'Deposit' || txn.transactionType === 'Interest_Gain' || txn.transactionType === 'Debit') {
          // Deposit means money entered our bank FROM the contact
          given += Number(txn.amount);
        } else if (txn.transactionType === 'Withdrawal' || txn.transactionType === 'Credit') {
          // Withdrawal means money left our bank TO the contact
          taken += Number(txn.amount);
        }
      }
    });

    return { given, taken, net: given - taken };
  }, [ledger, selectedContactId]);

  return (
    <section className="mx-auto max-w-7xl space-y-5 pb-10" dir="rtl">
      
      {/* Header */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:flex-row">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">كشوفات العملاء والجهات</h1>
            <p className="text-sm text-slate-500">استخراج كشف حساب مفصل لكل عميل أو مقاول بناءً على الحركات المالية.</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="text-xs font-bold text-slate-600 mb-1.5 block">اختر الجهة / العميل</label>
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <select 
                value={selectedContactId} 
                onChange={(e) => setSelectedContactId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 bg-slate-50 pl-3 pr-10 text-sm font-semibold focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              >
                <option value="">-- اختر من القائمة --</option>
                {contacts.map(c => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600 mb-1.5 block">من تاريخ</label>
            <input 
              type="date" 
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" 
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600 mb-1.5 block">إلى تاريخ</label>
            <input 
              type="date" 
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" 
            />
          </div>
        </div>
      </div>

      {/* Report Area */}
      {selectedContactId ? (
        <PrintReportWrapper title={`كشف حساب: ${selectedContact?.name || ''}`} subtitle="مستخرج من النظام المالي">
          
          {/* Summary Cards */}
          <div className="grid gap-4 md:grid-cols-3 mb-6">
            <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 text-emerald-800 mb-2">
                <ArrowDownRight className="h-4 w-4" />
                <span className="text-sm font-bold">إجمالي ما تم استلامه منه (إيداعات)</span>
              </div>
              <div className="text-xl font-black text-emerald-700" dir="ltr">{formatMoney(totals.given)}</div>
            </div>
            
            <div className="rounded-lg border border-red-100 bg-red-50 p-4">
              <div className="flex items-center gap-2 text-red-800 mb-2">
                <ArrowUpRight className="h-4 w-4" />
                <span className="text-sm font-bold">إجمالي ما تم صرفه له (سحوبات)</span>
              </div>
              <div className="text-xl font-black text-red-700" dir="ltr">{formatMoney(totals.taken)}</div>
            </div>

            <div className={`rounded-lg border p-4 ${totals.net >= 0 ? 'border-indigo-100 bg-indigo-50' : 'border-orange-100 bg-orange-50'}`}>
              <div className="flex items-center gap-2 mb-2">
                <span className={`text-sm font-bold ${totals.net >= 0 ? 'text-indigo-800' : 'text-orange-800'}`}>صافي الرصيد</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-white bg-opacity-50 font-bold border">
                  {totals.net === 0 ? 'متزن' : totals.net > 0 ? 'لصالحنا' : 'لصالحه'}
                </span>
              </div>
              <div className={`text-xl font-black ${totals.net >= 0 ? 'text-indigo-700' : 'text-orange-700'}`} dir="ltr">
                {formatMoney(Math.abs(totals.net))}
              </div>
            </div>
          </div>

          {/* Ledger Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="px-5 py-3">رقم السند</th>
                    <th className="px-5 py-3">التاريخ</th>
                    <th className="px-5 py-3">النوع</th>
                    <th className="px-5 py-3">الحساب البنكي</th>
                    <th className="px-5 py-3">البيان</th>
                    <th className="px-5 py-3 text-emerald-700" dir="ltr">استلام (مِنه)</th>
                    <th className="px-5 py-3 text-red-600" dir="ltr">صرف (إليه)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerStatus === 'loading' ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-indigo-600" />
                      </td>
                    </tr>
                  ) : ledger.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-slate-500 font-medium">لا توجد حركات مسجلة لهذا العميل في هذه الفترة.</td>
                    </tr>
                  ) : (
                    ledger.map((txn) => {
                      // Filter in UI just to be safe if backend didn't filter
                      if (txn.contact?._id !== selectedContactId && txn.contact !== selectedContactId) return null;

                      let isGiven = txn.transactionType === 'Deposit' || txn.transactionType === 'Debit';
                      let accName = isGiven ? txn.destinationAccount?.name : txn.sourceAccount?.name;
                      let typeLabel = isGiven ? 'سند قبض' : 'سند صرف';

                      return (
                        <tr key={txn._id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3 font-medium text-slate-900">{txn.transactionId}</td>
                          <td className="px-5 py-3 text-slate-500 text-xs" dir="ltr">{formatDate(txn.date)}</td>
                          <td className="px-5 py-3">
                            <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-bold ${isGiven ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                              {typeLabel}
                            </span>
                          </td>
                          <td className="px-5 py-3 font-medium text-slate-700">{accName || '-'}</td>
                          <td className="px-5 py-3 text-slate-600 max-w-xs truncate" title={txn.description}>{txn.description}</td>
                          <td className="px-5 py-3 font-bold tabular-nums text-emerald-700 bg-emerald-50 bg-opacity-30" dir="ltr">
                            {isGiven ? formatMoney(txn.amount) : '-'}
                          </td>
                          <td className="px-5 py-3 font-bold tabular-nums text-red-600 bg-red-50 bg-opacity-30" dir="ltr">
                            {!isGiven ? formatMoney(txn.amount) : '-'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </PrintReportWrapper>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 py-20 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm border border-slate-200">
            <Users className="h-8 w-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">لم يتم اختيار جهة</h3>
          <p className="mt-2 max-w-sm text-sm text-slate-500">
            يرجى اختيار العميل أو الجهة من القائمة بالأعلى لعرض كشف الحساب التفصيلي الخاص به.
          </p>
        </div>
      )}
    </section>
  );
}
