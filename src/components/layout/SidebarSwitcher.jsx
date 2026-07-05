'use client';

import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAccounts, setGlobalSelectedAccountId, initializeGlobalAccount } from '@/store/slices/accountSlice';
import { Wallet } from 'lucide-react';

export default function SidebarSwitcher() {
  const dispatch = useDispatch();
  const { accounts, globalSelectedAccountId } = useSelector((state) => state.accounts);

  useEffect(() => {
    dispatch(initializeGlobalAccount());
    if (accounts.length === 0) {
      dispatch(fetchAccounts({ limit: 100 }));
    }
  }, [dispatch, accounts.length]);

  const assetAccounts = useMemo(() => {
    return accounts.filter((a) => a.type === 'Bank');
  }, [accounts]);

  const selectedAccName = useMemo(() => {
    if (!globalSelectedAccountId) return 'جميع الحسابات';
    const acc = assetAccounts.find(a => a._id === globalSelectedAccountId);
    return acc ? acc.name : 'جميع الحسابات';
  }, [globalSelectedAccountId, assetAccounts]);

  return (
    <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
      <label className="text-xs font-bold text-slate-500 mb-2 flex items-center gap-1.5">
        <Wallet className="h-3 w-3" />
        الحساب النشط (عام)
      </label>
      <select
        value={globalSelectedAccountId}
        onChange={(e) => dispatch(setGlobalSelectedAccountId(e.target.value))}
        className="w-full h-9 rounded border border-slate-300 bg-white px-2 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
      >
        <option value="">-- جميع البنوك --</option>
        {assetAccounts.map(acc => (
          <option key={acc._id} value={acc._id}>{acc.name}</option>
        ))}
      </select>
    </div>
  );
}
