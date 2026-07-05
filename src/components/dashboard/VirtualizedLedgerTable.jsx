import React, { useMemo } from 'react';
import { List, AutoSizer } from 'react-virtualized';

/**
 * VirtualizedLedgerTable – efficiently renders thousands of ledger rows.
 * Uses List instead of Table to allow perfect Tailwind CSS styling and RTL compatibility.
 */
const VirtualizedLedgerTable = ({ ledger }) => {
  // Prepare rows with necessary display fields
  const rows = useMemo(() => {
    return ledger.map((txn) => {
      const date = new Date(txn.date || txn.createdAt).toLocaleDateString('ar-EG');
      const type = txn.transactionType;
      const amount = Number(txn.amount).toLocaleString('en-EG');
      const description = txn.description || '';
      return { date, type, amount, description };
    });
  }, [ledger]);

  const rowRenderer = ({ index, key, style }) => {
    const item = rows[index];
    const isEven = index % 2 === 0;
    
    // Badge logic
    const badgeColor = item.type === 'Deposit' ? 'bg-emerald-100 text-emerald-700' : item.type === 'Withdrawal' ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-700';
    const badgeText = item.type === 'Deposit' ? 'إيداع' : item.type === 'Withdrawal' ? 'سحب/صرف' : 'تحويل';

    return (
      <div 
        key={key} 
        style={style} 
        dir="rtl"
        className={`px-3 md:px-4 border-b border-slate-100 hover:bg-slate-50 transition-colors ${isEven ? 'bg-white' : 'bg-slate-50/50'}`}
      >
        {/* Mobile Layout (Visible < md) */}
        <div className="flex md:hidden flex-col justify-center h-full w-full py-1">
           <div className="flex justify-between items-center w-full mb-1">
              <div className="flex items-center gap-2">
                 <span className="text-xs text-slate-500 font-bold">{item.date}</span>
                 <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeColor}`}>
                   {badgeText}
                 </span>
              </div>
              <div className="text-sm font-black text-slate-900 tabular-nums">{item.amount}</div>
           </div>
           <div className="text-[11px] text-slate-500 truncate w-full">{item.description || 'بدون بيان'}</div>
        </div>

        {/* Desktop Layout (Visible >= md) */}
        <div className="hidden md:flex items-center h-full w-full">
          <div className="w-1/5 text-right font-bold text-slate-700 truncate pl-2">{item.date}</div>
          <div className="w-1/5 text-right text-slate-600 truncate pl-2">
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${badgeColor}`}>
              {badgeText}
            </span>
          </div>
          <div className="w-1/5 text-right font-black text-slate-800 tabular-nums truncate pl-2">{item.amount}</div>
          <div className="w-2/5 text-right text-slate-600 truncate">{item.description || 'بدون بيان'}</div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-[500px] border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
      {/* Fixed Header (Desktop Only) */}
      <div className="hidden md:flex items-center px-4 py-3 bg-slate-900 border-b border-slate-700 text-white font-bold shadow-sm z-10">
        <div className="w-1/5 text-right">التاريخ</div>
        <div className="w-1/5 text-right">النوع</div>
        <div className="w-1/5 text-right">المبلغ</div>
        <div className="w-2/5 text-right">الوصف</div>
      </div>
      
      {/* Virtualized Body */}
      <div className="flex-1 w-full relative">
        <AutoSizer>
          {({ width, height }) => (
            <List
              width={width}
              height={height}
              rowCount={rows.length}
              rowHeight={60}
              rowRenderer={rowRenderer}
              className="outline-none"
            />
          )}
        </AutoSizer>
      </div>
    </div>
  );
};

export default VirtualizedLedgerTable;
