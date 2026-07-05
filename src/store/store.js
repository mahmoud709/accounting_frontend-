import { configureStore } from '@reduxjs/toolkit';
import accountReducer from './slices/accountSlice';
import transactionReducer from './slices/transactionSlice';
import contactReducer from './slices/contactSlice';
import checkReducer from './slices/checkSlice';
import alertReducer from './slices/alertSlice';

export const store = configureStore({
  reducer: {
    accounts: accountReducer,
    transactions: transactionReducer,
    contacts: contactReducer,
    checks: checkReducer,
    alerts: alertReducer,
  },
});
