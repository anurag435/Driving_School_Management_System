import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const QUICK_ROLES = [
  { role: 'owner', label: 'Owner', desc: 'Full access' },
  { role: 'office', label: 'Office', desc: 'Desk & enrol' },
  { role: 'instructor', label: 'Instructor', desc: 'My schedule' },
  { role: 'learner', label: 'Learner', desc: 'Book lessons' },
];

export default function AuthPage({ mode }) {
  const { user, signIn, demoLogin } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busyRole, setBusyRole] = useState('');
  const isRegister = mode === 'register';

  if (user) return <Navigate to="/" replace />;

  const formatError = (err) =>
    err.response?.data?.message ||
    (err.response ? `Request failed (${err.response.status})` : 'Cannot reach the server');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await signIn(mode, form);
    } catch (err) {
      setError(formatError(err));
    }
  };

  const handleQuickLogin = async (role) => {
    setError('');
    setBusyRole(role);
    try {
      await demoLogin(role);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusyRole('');
    }
  };

  const field = (key, type, label) => (
    <input
      required
      type={type}
      placeholder={label}
      className="input"
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
    />
  );

  return (
    <div className="grid min-h-screen bg-white md:grid-cols-2">
      <div className="hidden flex-col justify-center bg-gradient-to-br from-eggplant-950 via-eggplant-800 to-eggplant-600 p-14 text-white md:flex">
        <span className="mb-6 inline-flex w-fit items-center rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-semibold tracking-[0.18em] text-eggplant-50 uppercase backdrop-blur-sm">
          Pune · 6 AM – 8 PM IST
        </span>
        <h1 className="font-display text-6xl font-bold leading-tight tracking-tight text-white">
          First<span className="italic text-eggplant-200">Gear</span>
        </h1>
        <p className="font-display mt-3 text-2xl font-semibold text-eggplant-100/95">
          Master the road with calm precision.
        </p>
        <p className="mt-5 max-w-md text-base leading-relaxed text-eggplant-100/85">
          From your very first enquiry to your driving licence — schedule 45-minute car and 30-minute scooter sessions with atomic, conflict-free slot booking.
        </p>
        <div className="mt-10 grid max-w-md grid-cols-3 gap-3 border-t border-white/15 pt-6">
          {[
            ['45 min', 'Car lessons'],
            ['30 min', 'Scooter lessons'],
            ['3 hrs', 'Free reschedule'],
          ].map(([big, small]) => (
            <div
              key={small}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-3 transition duration-200 hover:border-white/35 hover:bg-white/10"
            >
              <p className="font-display text-xl font-bold text-white">{big}</p>
              <p className="mt-0.5 text-xs text-eggplant-200">{small}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-center bg-eggplant-50/30 p-6">
        <div className="w-full max-w-sm space-y-5 rounded-2xl border-2 border-eggplant-200 bg-white p-7 shadow-lg shadow-eggplant-900/5 ring-1 ring-eggplant-100/70 transition duration-200 hover:border-eggplant-300 hover:shadow-xl">
          <form onSubmit={submit} className="space-y-4">
            <div className="md:hidden">
              <p className="font-display text-3xl font-bold text-eggplant-800">FirstGear</p>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-eggplant-900">
                {isRegister ? 'Create your account' : 'Welcome back'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {isRegister
                  ? 'Register as a new learner to get started.'
                  : 'Sign in with your account or pick a demo role below.'}
              </p>
            </div>
            {isRegister && field('name', 'text', 'Full name')}
            {field('email', 'email', 'Email')}
            {field('password', 'password', 'Password')}
            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}
            <button disabled={!!busyRole} className="btn w-full">
              {isRegister ? 'Register' : 'Log in'}
            </button>
          </form>

          {!isRegister && (
            <div className="space-y-2.5 border-t border-eggplant-100 pt-4">
              <p className="text-center text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Quick login (no signup needed)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {QUICK_ROLES.map(({ role, label, desc }) => (
                  <button
                    key={role}
                    type="button"
                    disabled={!!busyRole}
                    onClick={() => handleQuickLogin(role)}
                    className="group cursor-pointer rounded-xl border border-eggplant-200 bg-eggplant-50/60 px-3 py-2.5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-eggplant-600 hover:bg-eggplant-100 hover:shadow-sm active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <p className="text-sm font-bold text-eggplant-900 transition group-hover:text-eggplant-700">
                      {busyRole === role ? 'Entering...' : label}
                    </p>
                    <p className="text-[11px] text-eggplant-700/80">{desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <Link
            to={isRegister ? '/login' : '/register'}
            className="block text-center text-sm font-medium text-eggplant-700 transition hover:text-eggplant-900 hover:underline"
          >
            {isRegister ? 'I already have an account' : 'New learner? Register'}
          </Link>
        </div>
      </div>
    </div>
  );
}
