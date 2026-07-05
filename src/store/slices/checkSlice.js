import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';
const getAuthToken = () => typeof window !== 'undefined' ? window.localStorage.getItem('omega_auth_token') : null;
export const fetchChecks = createAsyncThunk('checks/fetchChecks', async (filters = {}, { rejectWithValue }) => {
  try {
    const queryParams = new URLSearchParams();
    if (filters.type) queryParams.set('type', filters.type);
    if (filters.status) queryParams.set('status', filters.status);

    const res = await fetch(`${API_BASE_URL}/api/checks?${queryParams.toString()}`, {
      headers: { Authorization: `Bearer ${getAuthToken()}` },
    });
    if (!res.ok) throw new Error('فشل جلب الشيكات');
    const data = await res.json();
    return data.data.checks;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const createCheck = createAsyncThunk('checks/createCheck', async (checkData, { rejectWithValue }) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/checks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getAuthToken()}`,
      },
      body: JSON.stringify(checkData),
    });
    const data = await res.json();
    if (!res.ok) {
      return rejectWithValue(data); // Pass the full error data to the frontend
    }
    return data.data;
  } catch (error) {
    return rejectWithValue({ message: error.message || 'Network Error' });
  }
});

export const clearCheck = createAsyncThunk('checks/clearCheck', async (id, { rejectWithValue }) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/checks/${id}/clear`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${getAuthToken()}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'فشل تحصيل الشيك');
    return data.data.check; // Return updated check
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const bounceCheck = createAsyncThunk('checks/bounceCheck', async (id, { rejectWithValue }) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/checks/${id}/bounce`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${getAuthToken()}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'فشل رفض الشيك');
    return data.data.check; // Return updated check
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const deleteCheck = createAsyncThunk('checks/deleteCheck', async (id, { rejectWithValue }) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/checks/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${getAuthToken()}` },
    });
    if (!res.ok) throw new Error('فشل حذف الشيك');
    return id;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

const checkSlice = createSlice({
  name: 'checks',
  initialState: {
    checks: [],
    status: 'idle',
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchChecks.pending, (state) => { state.status = 'loading'; })
      .addCase(fetchChecks.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.checks = action.payload;
      })
      .addCase(fetchChecks.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(createCheck.fulfilled, (state, action) => {
        state.checks.unshift(action.payload.check);
      })
      .addCase(clearCheck.fulfilled, (state, action) => {
        const index = state.checks.findIndex(c => c._id === action.payload._id);
        if (index !== -1) state.checks[index] = action.payload;
      })
      .addCase(bounceCheck.fulfilled, (state, action) => {
        const index = state.checks.findIndex(c => c._id === action.payload._id);
        if (index !== -1) state.checks[index] = action.payload;
      })
      .addCase(deleteCheck.fulfilled, (state, action) => {
        state.checks = state.checks.filter(c => c._id !== action.payload);
      });
  },
});

export default checkSlice.reducer;
