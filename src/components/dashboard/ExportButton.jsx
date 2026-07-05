import { Download } from 'lucide-react';
import useExportCSV from '@/hooks/useExportCSV';
import { useState } from 'react';

/**
 * Button that triggers CSV export of transactions.
 * Props:
 *  - accountId: optional, the bank account to filter by (empty = all)
 *  - fromDate / toDate: optional ISO date strings for date range filtering
 */
export default function ExportButton({ accountId = '', fromDate = '', toDate = '' }) {
  const { exportCSV, loading } = useExportCSV();

  const handleExport = async () => {
    try {
      await exportCSV({ accountId, fromDate, toDate });
    } catch (err) {
      console.error(err);
      alert('حدث خطأ أثناء التحميل');
    }
  };

  return (
    <button
      onClick={handleExport}
      disabled={loading}
      className="flex items-center justify-center w-full sm:w-auto gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl transition-all shadow-md font-bold"
    >
      <Download className="h-5 w-5" />
      {loading ? 'جارٍ التحميل...' : 'تصدير CSV'}
    </button>
  );
}
