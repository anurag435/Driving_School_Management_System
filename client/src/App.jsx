import { Routes, Route } from 'react-router-dom';
import AuthPage from './features/auth/AuthPage';
import Dashboard from './features/dashboard/Dashboard';
import ParentProgressPage from './features/progress/ParentProgressPage';
import ProtectedRoute from './routes/ProtectedRoute';
import { ToastProvider } from './components/Toast';
import { ThemeProvider } from './context/ThemeContext';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <Routes>
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route path="/progress/:token" element={<ParentProgressPage />} />
          <Route
            path="*"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
        </Routes>
      </ToastProvider>
    </ThemeProvider>
  );
}
