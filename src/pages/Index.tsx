
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import AppLayout from '@/components/AppLayout';
import { AppProvider } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import Home from './site/Home';

/** `/` is the marketing home for visitors and the workspace for signed-in users; workspace paths (/calculator, /events…) need sign-in. */
const Index: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const { pathname } = useLocation();

  if (isLoading) return <div style={{ minHeight: '100vh', background: '#f6f4ee' }} aria-busy="true" />;
  if (!isAuthenticated) {
    // Workspace addresses such as /calculator need an account: sign in, then come back.
    if (pathname !== '/') return <Navigate to={`/login?redirect=${encodeURIComponent(pathname)}`} replace />;
    return <Home />;
  }

  return (
    <AppProvider>
      <AppLayout />
    </AppProvider>
  );
};

export default Index;
