import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';
const getAuthToken = () => typeof window !== 'undefined' ? window.localStorage.getItem('omega_auth_token') : null;

export const fetchAlerts = createAsyncThunk('alerts/fetchAlerts', async (_, { rejectWithValue }) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/alerts`, {
      headers: { Authorization: `Bearer ${getAuthToken()}` },
    });
    if (!res.ok) throw new Error('فشل جلب التنبيهات');
    const data = await res.json();
    return data.data.alerts || data.data; // Handle potential wrapper
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const resolveAlert = createAsyncThunk('alerts/resolveAlert', async (alertId, { rejectWithValue }) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/alerts/${alertId}/resolve`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${getAuthToken()}` },
    });
    if (!res.ok) throw new Error('فشل تحديد التنبيه كمحلول');
    const data = await res.json();
    return data.data.alert || data.data; // Handle potential wrapper
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

const alertSlice = createSlice({
  name: 'alerts',
  initialState: {
    alerts: [],
    status: 'idle',
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAlerts.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchAlerts.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.alerts = action.payload;
      })
      .addCase(fetchAlerts.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(resolveAlert.fulfilled, (state, action) => {
        const resolvedAlert = action.payload;
        const index = state.alerts.findIndex(a => a._id === resolvedAlert._id);
        if (index !== -1) {
          state.alerts[index] = resolvedAlert;
        }
      });
  },
});

export default alertSlice.reducer;
