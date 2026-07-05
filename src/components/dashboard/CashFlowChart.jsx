import React, { useState, useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
} from 'recharts';

// Gradient definitions for inflow and outflow
const GradientDefs = () => (
  <defs>
    <linearGradient id="colorInflow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
    </linearGradient>
    <linearGradient id="colorOutflow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8} />
      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
    </linearGradient>
  </defs>
);

/**
 * CashFlowChart – displays inflow & outflow trends over a selectable period.
 * Arabic UI, right‑to‑left alignment, premium styling.
 */
const CashFlowChart = ({ ledger }) => {
  const [filter, setFilter] = useState('7d'); // '7d' | '30d' | 'custom'
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // Resolve the date range based on filter selection
  const dateRange = useMemo(() => {
    const now = new Date();
    let start = null;
    let end = now;
    if (filter === '7d') {
      start = new Date(now);
      start.setDate(now.getDate() - 7);
    } else if (filter === '30d') {
      start = new Date(now);
      start.setDate(now.getDate() - 30);
    } else if (filter === 'custom' && customFrom && customTo) {
      start = new Date(customFrom);
      end = new Date(customTo);
    }
    return { start, end };
  }, [filter, customFrom, customTo]);

  // Filter ledger entries to the selected window
  const filtered = useMemo(() => {
    if (!dateRange.start) return ledger;
    return ledger.filter((txn) => {
      const d = new Date(txn.date || txn.createdAt);
      return d >= dateRange.start && d <= dateRange.end;
    });
  }, [ledger, dateRange]);

  // Aggregate daily inflow / outflow totals
  const chartData = useMemo(() => {
    const map = {};
    filtered.forEach((txn) => {
      const d = new Date(txn.date || txn.createdAt);
      const key = d.toISOString().split('T')[0]; // YYYY‑MM‑DD
      if (!map[key]) {
        map[key] = { date: key, inflow: 0, outflow: 0 };
      }
      if (['Deposit', 'Interest_Gain'].includes(txn.transactionType)) {
        map[key].inflow += Number(txn.amount);
      } else if (txn.transactionType === 'Withdrawal') {
        map[key].outflow += Number(txn.amount);
      }
    });
    // Ensure continuous days even when no data
    const entries = [];
    if (dateRange.start) {
      const start = new Date(dateRange.start);
      const end = new Date(dateRange.end);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const key = d.toISOString().split('T')[0];
        entries.push(map[key] || { date: key, inflow: 0, outflow: 0 });
      }
    } else {
      // fallback to sorted map values
      entries.push(...Object.values(map).sort((a, b) => new Date(a.date) - new Date(b.date)));
    }
    return entries;
  }, [filtered, dateRange]);

  return (
    <section className="bg-white p-6 rounded-3xl shadow-md border border-slate-100">
      <h2 className="text-lg font-bold mb-4">تحليل تدفقات نقدية ديناميكي</h2>
      <div className="flex flex-col sm:flex-row items-center gap-3 mb-4">
        <button
          className={`px-3 py-1 rounded ${filter === '7d' ? 'bg-indigo-600 text-white' : 'bg-gray-200'}`}
          onClick={() => setFilter('7d')}
        >
          آخر 7 أيام
        </button>
        <button
          className={`px-3 py-1 rounded ${filter === '30d' ? 'bg-indigo-600 text-white' : 'bg-gray-200'}`}
          onClick={() => setFilter('30d')}
        >
          آخر شهر
        </button>
        <button
          className={`px-3 py-1 rounded ${filter === 'custom' ? 'bg-indigo-600 text-white' : 'bg-gray-200'}`}
          onClick={() => setFilter('custom')}
        >
          نطاق مخصص
        </button>
        {filter === 'custom' && (
          <>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="border rounded px-2 py-1"
            />
            <span className="mx-1">إلى</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="border rounded px-2 py-1"
            />
          </>
        )}
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
          <GradientDefs />
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" tickFormatter={(t) => new Date(t).toLocaleDateString('ar-EG') } />
          <YAxis tickFormatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
          <Tooltip
            formatter={(value) => new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' }).format(value)}
            labelFormatter={(label) => new Date(label).toLocaleDateString('ar-EG')}
            contentStyle={{ borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
          />
          <Legend verticalAlign="top" height={36} />
          <Area type="monotone" dataKey="inflow" stroke="#10b981" fill="url(#colorInflow)" name="الإيرادات" />
          <Area type="monotone" dataKey="outflow" stroke="#ef4444" fill="url(#colorOutflow)" name="المصروفات" />
        </AreaChart>
      </ResponsiveContainer>
    </section>
  );
};

export default CashFlowChart;
