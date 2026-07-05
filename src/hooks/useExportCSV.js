import { useState } from 'react';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

const getAuthToken = () => {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('omega_auth_token');
};

/**
 * useExportCSV – a reusable hook that handles CSV export requests.
 * It returns an `exportCSV` function and a `loading` flag.
 *
 * Usage:
 *   const { exportCSV, loading } = useExportCSV();
 *   exportCSV({ accountId, fromDate, toDate });
 */
export default function useExportCSV() {
  const [loading, setLoading] = useState(false);

  const exportCSV = async ({ accountId = '', fromDate = '', toDate = '' } = {}) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (accountId) params.append('accountId', accountId);
      if (fromDate) params.append('fromDate', fromDate);
      if (toDate) params.append('toDate', toDate);

      const response = await fetch(`${API_BASE_URL}/api/transactions/export?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
        },
      });
      if (!response.ok) throw new Error('Export failed');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `transactions_${accountId || 'all'}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      // Propagate error so callers can show UI feedback if needed
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { exportCSV, loading };
}
