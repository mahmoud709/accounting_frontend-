import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '';

const getAuthToken = () => {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('omega_auth_token');
};

const parseBackendError = async (response) => {
  try {
    const payload = await response.json();
    return {
      message: payload?.message || payload?.error || 'فشل تنفيذ طلب القيد',
      details: payload?.details || payload?.errors || null,
      statusCode: response.status,
    };
  } catch {
    return {
      message: 'فشل تنفيذ طلب القيد',
      details: null,
      statusCode: response.status,
    };
  }
};

const fetchTransactionPage = async (params) => {
  const token = getAuthToken();
  const response = await fetch(`${API_BASE_URL}/api/transactions?${params.toString()}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw await parseBackendError(response);
  }

  return response.json();
};

export const submitTransaction = createAsyncThunk(
  'transactions/submit',
  async (transaction, { rejectWithValue }) => {
    const isInterestGain = transaction.transactionType === 'Interest_Gain';
    const endpoint = isInterestGain ? '/api/transactions/interest-gain' : '/api/transactions';

    try {
      const token = getAuthToken();
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(transaction),
      });

      if (!response.ok) {
        return rejectWithValue(await parseBackendError(response));
      }

      const payload = await response.json();
      return payload.data;
    } catch (error) {
      return rejectWithValue({
        message: error?.message || 'تعذر الاتصال بالخادم أثناء ترحيل القيد',
        details: null,
        statusCode: null,
      });
    }
  }
);

export const fetchLedger = createAsyncThunk(
  'transactions/fetchLedger',
  async ({ page = 1, limit = 15, accountId, contactId, fromDate, toDate } = {}, { rejectWithValue }) => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });

    if (accountId) params.set('accountId', accountId);
    if (contactId) params.set('contactId', contactId);
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);

    try {
      const payload = await fetchTransactionPage(params);
      return {
        entries: payload.data || [],
        pagination: payload.pagination || null,
      };
    } catch (error) {
      return rejectWithValue({
        message: error?.message || 'تعذر الاتصال بالخادم أثناء تحميل سجل المعاملات',
        details: null,
        statusCode: null,
      });
    }
  }
);

export const fetchAccountStatement = createAsyncThunk(
  'transactions/fetchAccountStatement',
  async ({ accountId, fromDate, toDate } = {}, { rejectWithValue }) => {
    if (!accountId) {
      return rejectWithValue({ message: 'اختر حسابًا لعرض كشف الحساب', details: null, statusCode: null });
    }

    try {
      const firstParams = new URLSearchParams({
        page: '1',
        limit: '100',
        accountId,
      });

      if (fromDate) firstParams.set('fromDate', fromDate);
      if (toDate) firstParams.set('toDate', toDate);

      const firstPayload = await fetchTransactionPage(firstParams);
      const firstEntries = firstPayload.data || [];
      const pages = firstPayload.pagination?.pages || 1;
      const requests = [];

      for (let page = 2; page <= pages; page += 1) {
        const params = new URLSearchParams(firstParams);
        params.set('page', String(page));
        requests.push(fetchTransactionPage(params));
      }

      const remainingPayloads = await Promise.all(requests);
      const remainingEntries = remainingPayloads.flatMap((payload) => payload.data || []);

      return {
        entries: [...firstEntries, ...remainingEntries],
        pagination: firstPayload.pagination || null,
      };
    } catch (error) {
      return rejectWithValue(error?.message ? error : {
        message: 'تعذر تحميل كشف الحساب',
        details: null,
        statusCode: null,
      });
    }
  }
);

const initialState = {
  ledger: [],
  pagination: null,
  statementEntries: [],
  statementPagination: null,
  statementStatus: 'idle',
  statementError: null,
  currentTransaction: null,
  submitStatus: 'idle',
  ledgerStatus: 'idle',
  transactionError: null,
};

const transactionSlice = createSlice({
  name: 'transactions',
  initialState,
  reducers: {
    clearTransactionError(state) {
      state.transactionError = null;
      state.statementError = null;
    },
    clearCurrentTransaction(state) {
      state.currentTransaction = null;
      state.submitStatus = 'idle';
    },
    clearAccountStatement(state) {
      state.statementEntries = [];
      state.statementPagination = null;
      state.statementStatus = 'idle';
      state.statementError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitTransaction.pending, (state) => {
        state.submitStatus = 'loading';
        state.transactionError = null;
      })
      .addCase(submitTransaction.fulfilled, (state, action) => {
        state.submitStatus = 'succeeded';
        state.currentTransaction = action.payload;
        state.ledger = [action.payload, ...state.ledger];
      })
      .addCase(submitTransaction.rejected, (state, action) => {
        state.submitStatus = 'failed';
        state.transactionError = action.payload || {
          message: action.error.message || 'فشل تنفيذ طلب القيد',
          details: null,
          statusCode: null,
        };
      })
      .addCase(fetchLedger.pending, (state) => {
        state.ledgerStatus = 'loading';
        state.transactionError = null;
      })
      .addCase(fetchLedger.fulfilled, (state, action) => {
        state.ledgerStatus = 'succeeded';
        state.ledger = action.payload.entries;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchLedger.rejected, (state, action) => {
        state.ledgerStatus = 'failed';
        state.transactionError = action.payload || {
          message: action.error.message || 'تعذر تحميل سجل المعاملات',
          details: null,
          statusCode: null,
        };
      })
      .addCase(fetchAccountStatement.pending, (state) => {
        state.statementStatus = 'loading';
        state.statementError = null;
      })
      .addCase(fetchAccountStatement.fulfilled, (state, action) => {
        state.statementStatus = 'succeeded';
        state.statementEntries = action.payload.entries;
        state.statementPagination = action.payload.pagination;
      })
      .addCase(fetchAccountStatement.rejected, (state, action) => {
        state.statementStatus = 'failed';
        state.statementEntries = [];
        state.statementError = action.payload || {
          message: action.error.message || 'تعذر تحميل كشف الحساب',
          details: null,
          statusCode: null,
        };
      });
  },
});

export const { clearTransactionError, clearCurrentTransaction, clearAccountStatement } = transactionSlice.actions;
export default transactionSlice.reducer;
