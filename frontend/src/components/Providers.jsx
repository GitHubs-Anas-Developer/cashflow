'use client';

import { useEffect } from 'react';
import { Provider } from 'react-redux';
import { api } from '@/lib/api';
import { store, useAppDispatch } from '@/store';
import { markInitialized, setSession } from '@/store/authSlice';
import { setDarkMode } from '@/store/uiSlice';
import { ToastContainer } from './ToastContainer';

function SessionHydrator({ children }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const savedDark = localStorage.getItem('cf_dark_mode') === '1';
    dispatch(setDarkMode(savedDark));

    const token = localStorage.getItem('cf_access_token');
    if (!token) {
      dispatch(markInitialized());
      return;
    }

    api
      .get('/auth/me')
      .then((res) => {
        if (res.data?.data?.user) {
          dispatch(
            setSession({
              user: res.data.data.user,
              workspaces: res.data.data.workspaces || [],
            })
          );
        } else {
          dispatch(markInitialized());
        }
      })
      .catch(() => {
        dispatch(markInitialized());
      });
  }, [dispatch]);

  return (
    <>
      {children}
      <ToastContainer />
    </>
  );
}

export function Providers({ children }) {
  return (
    <Provider store={store}>
      <SessionHydrator>{children}</SessionHydrator>
    </Provider>
  );
}
