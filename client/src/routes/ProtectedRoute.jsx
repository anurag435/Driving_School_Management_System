import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DashboardSkeleton } from '../components/Skeleton';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="mx-auto max-w-6xl p-8">
        <DashboardSkeleton />
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}
