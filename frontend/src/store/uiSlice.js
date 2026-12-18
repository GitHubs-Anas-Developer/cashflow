import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  sidebarCollapsed: false,
  darkMode: false,
  toasts: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setDarkMode(state, action) {
      state.darkMode = action.payload;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', action.payload);
      }
      if (typeof window !== 'undefined') {
        localStorage.setItem('cf_dark_mode', action.payload ? '1' : '0');
      }
    },
    addToast(state, action) {
      state.toasts.push({
        ...action.payload,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      });
    },
    removeToast(state, action) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const { toggleSidebar, setDarkMode, addToast, removeToast } = uiSlice.actions;
export default uiSlice.reducer;
