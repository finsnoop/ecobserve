
import React from 'react';
import AppLayout from '@/components/AppLayout';
import { AppProvider } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import Home from './site/Home';

/** `/` is the marketing home for visitors and the workspace for signed-in users. */
const Index: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <div style={{ minHeight: '100vh', background: '#f6f4ee' }} aria-busy="true" />;
  if (!isAuthenticated) return <Home />;

  return (
    <AppProvider>
      <AppLayout />
    </AppProvider>
  );
};

export default Index;
