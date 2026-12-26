import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function AuthPage({ mode }) {
  const { user, signIn } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const isRegister = mode === 'register';

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await signIn(mode, form);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (err.response ? `Request failed (${err.response.status})` : 'Cannot reach the server')
      );
    }
  };

  const field = (key, type, label) => (
    <input required type={type} placeholder={label} className="input" value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
  );

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-center bg-gradient-to-br from-indigo-700 to-sky-500 p-12 text-white md:flex">
        <h1 className="text-5xl font-extrabold">FirstGear</h1>
        <p className="mt-4 text-xl">From your first call to your driving licence.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="card w-full max-w-sm space-y-4">
          <h2 className="text-2xl font-bold">{isRegister ? 'Create your account' : 'Welcome back'}</h2>
          {isRegister && field('name', 'text', 'Full name')}
          {field('email', 'email', 'Email')}
          {field('password', 'password', 'Password')}
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button className="btn w-full">{isRegister ? 'Register' : 'Log in'}</button>
          <Link to={isRegister ? '/login' : '/register'} className="block text-center text-sm text-indigo-600">
            {isRegister ? 'I already have an account' : 'New learner? Register'}
          </Link>
        </form>
      </div>
    </div>
  );
}