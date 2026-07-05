import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

const getAuthToken = () => {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('omega_auth_token');
};

const getErrorMessage = async (response) => {
  try {
    const payload = await response.json();
    return payload?.message || payload?.error || 'فشل تنفيذ طلب الحسابات';
  } catch {
    return 'فشل تنفيذ طلب الحسابات';
  }
};

export const lookupAccountByCode = createAsyncThunk(
  'accounts/lookupByCode',
  async (code, { rejectWithValue }) => {
    const normalizedCode = String(code || '').trim().toUpperCase();

    if (!normalizedCode) {
      return rejectWithValue('كود الحساب مطلوب');
    }

    try {
      const token = getAuthToken();
      const response = await fetch(
        `${API_BASE_URL}/api/accounts/lookup/${encodeURIComponent(normalizedCode)}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          cache: 'no-store',
        }
      );

      if (!response.ok) {
        return rejectWithValue(await getErrorMessage(response));
      }

      const payload = await response.json();
      return payload.data;
    } catch (error) {
      return rejectWithValue(error?.message || 'تعذر الاتصال بالخادم أثناء البحث عن الحساب');
    }
  }
);

export const fetchAccounts = createAsyncThunk(
  'accounts/fetchAccounts',
  async ({ search = '', page = 1, limit = 100 } = {}, { rejectWithValue }) => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });

    if (search.trim()) params.set('search', search.trim());

    try {
      const token = getAuthToken();
      const response = await fetch(`${API_BASE_URL}/api/accounts?${params.toString()}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        cache: 'no-store',
      });

      if (!response.ok) {
        return rejectWithValue(await getErrorMessage(response));
      }

      const payload = await response.json();
      return {
        accounts: payload.data || [],
        pagination: payload.pagination || null,
      };
    } catch (error) {
      return rejectWithValue(error?.message || 'تعذر الاتصال بالخادم أثناء تحميل الحسابات');
    }
  }
);

export const createAccount = createAsyncThunk(
  'accounts/createAccount',
  async (account, { rejectWithValue }) => {
    try {
      const token = getAuthToken();
      const response = await fetch(`${API_BASE_URL}/api/accounts`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(account),
      });

      if (!response.ok) {
        return rejectWithValue(await getErrorMessage(response));
      }

      const payload = await response.json();
      return payload.data;
    } catch (error) {
      return rejectWithValue(error?.message || 'تعذر الاتصال بالخادم أثناء إنشاء الحساب');
    }
  }
);

const initialState = {
  accounts: [],
  accountsPagination: null,
  accountsStatus: 'idle',
  accountsError: null,
  createStatus: 'idle',
  createError: null,
  lastCreatedAccount: null,
  currentLookupAccount: null,
  lookupStatus: 'idle',
  lookupError: null,
  globalSelectedAccountId: '', // Fix hydration by initializing empty
};

const accountSlice = createSlice({
  name: 'accounts',
  initialState,
  reducers: {
    clearCurrentLookupAccount(state) {
      state.currentLookupAccount = null;
      state.lookupStatus = 'idle';
      state.lookupError = null;
    },
    clearCreateAccountState(state) {
      state.createStatus = 'idle';
      state.createError = null;
      state.lastCreatedAccount = null;
    },
    initializeGlobalAccount(state) {
      if (typeof window !== 'undefined') {
        state.globalSelectedAccountId = localStorage.getItem('omega_global_account') || '';
      }
    },
    setGlobalSelectedAccountId(state, action) {
      state.globalSelectedAccountId = action.payload;
      if (typeof window !== 'undefined') {
        if (action.payload) {
          localStorage.setItem('omega_global_account', action.payload);
        } else {
          localStorage.removeItem('omega_global_account');
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(lookupAccountByCode.pending, (state) => {
        state.lookupStatus = 'loading';
        state.lookupError = null;
      })
      .addCase(lookupAccountByCode.fulfilled, (state, action) => {
        state.lookupStatus = 'succeeded';
        state.currentLookupAccount = action.payload;
      })
      .addCase(lookupAccountByCode.rejected, (state, action) => {
        state.lookupStatus = 'failed';
        state.currentLookupAccount = null;
        state.lookupError = action.payload || action.error.message || 'فشل البحث عن الحساب';
      })
      .addCase(fetchAccounts.pending, (state) => {
        state.accountsStatus = 'loading';
        state.accountsError = null;
      })
      .addCase(fetchAccounts.fulfilled, (state, action) => {
        state.accountsStatus = 'succeeded';
        state.accounts = action.payload.accounts;
        state.accountsPagination = action.payload.pagination;
      })
      .addCase(fetchAccounts.rejected, (state, action) => {
        state.accountsStatus = 'failed';
        state.accounts = [];
        state.accountsError = action.payload || action.error.message || 'تعذر تحميل الحسابات';
      })
      .addCase(createAccount.pending, (state) => {
        state.createStatus = 'loading';
        state.createError = null;
      })
      .addCase(createAccount.fulfilled, (state, action) => {
        state.createStatus = 'succeeded';
        state.lastCreatedAccount = action.payload;
        state.accounts = [action.payload, ...state.accounts];
      })
      .addCase(createAccount.rejected, (state, action) => {
        state.createStatus = 'failed';
        state.createError = action.payload || action.error.message || 'تعذر إنشاء الحساب';
      });
  },
});

export const { clearCurrentLookupAccount, clearCreateAccountState, setGlobalSelectedAccountId, initializeGlobalAccount } = accountSlice.actions;
export default accountSlice.reducer;
