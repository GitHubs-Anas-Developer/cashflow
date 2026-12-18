import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  user: null,
  workspaces: [],
  activeWorkspaceId: null,
  initialized: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession(state, action) {
      state.user = action.payload.user;
      state.workspaces = action.payload.workspaces;
      const wsId =
        action.payload.user.activeWorkspaceId ||
        action.payload.workspaces[0]?.id ||
        null;
      state.activeWorkspaceId = wsId;
      state.initialized = true;

      if (typeof window !== 'undefined') {
        if (action.payload.accessToken) {
          localStorage.setItem('cf_access_token', action.payload.accessToken);
        }
        if (action.payload.refreshToken) {
          localStorage.setItem('cf_refresh_token', action.payload.refreshToken);
        }
        if (wsId) {
          localStorage.setItem('cf_workspace_id', wsId);
        }
      }
    },
    setActiveWorkspace(state, action) {
      state.activeWorkspaceId = action.payload;
      if (state.user) state.user.activeWorkspaceId = action.payload;
      if (typeof window !== 'undefined') {
        localStorage.setItem('cf_workspace_id', action.payload);
      }
    },
    setWorkspaces(state, action) {
      state.workspaces = action.payload;
    },
    updateUser(state, action) {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    },
    markInitialized(state) {
      state.initialized = true;
    },
    clearSession(state) {
      state.user = null;
      state.workspaces = [];
      state.activeWorkspaceId = null;
      state.initialized = true;
      if (typeof window !== 'undefined') {
        localStorage.removeItem('cf_access_token');
        localStorage.removeItem('cf_refresh_token');
        localStorage.removeItem('cf_workspace_id');
      }
    },
  },
});

export const {
  setSession,
  setActiveWorkspace,
  setWorkspaces,
  updateUser,
  markInitialized,
  clearSession,
} = authSlice.actions;

export default authSlice.reducer;
