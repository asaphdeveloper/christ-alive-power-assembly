import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './useAuth';
import { LoadingSpinner } from '../components/LoadingSpinner';

export function RequireAuth() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <main className='route-loading' aria-busy='true'>
        <LoadingSpinner size='large' />
        <span className='sr-only'>Checking your session…</span>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to='/login' replace state={{ from: location }} />;
  }

  return <Outlet />;
}
