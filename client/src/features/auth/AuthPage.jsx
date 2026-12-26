import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../../components/ThemeToggle';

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
      <div className="hidden flex-col justify-center bg-gradient-to-br from-navy-900 via-navy-700 to-navy-500 p-14 text-white md:flex">
        <span className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-[#c27d38]/50 bg-[#c27d38]/20 px-4 py-1.5 text-xs font-semibold tracking-[0.18em] text-[#f5dec4] uppercase backdrop-blur-sm">
          <span className="h-2 w-2 rounded-full bg-[#d4904b]" />
          Pune · 6 AM – 8 PM IST
        </span>
        <h1 className="font-display text-6xl font-bold leading-tight tracking-tight text-white">
          First<span className="italic text-[#e6b47e]">Gear</span>
        </h1>
        <p className="font-display mt-3 text-2xl font-semibold text-navy-50/95">
          Master the road with calm precision.
        </p>
        <p className="mt-5 max-w-md text-base leading-relaxed text-navy-100/90">
          From your very first enquiry to your driving licence — schedule 45-minute car, 30-minute scooter, and 60-minute refresher sessions with conflict-free slot booking.
        </p>
        <div className="mt-10 grid max-w-md grid-cols-3 gap-3 border-t border-white/20 pt-6">
          {[
            ['45 min', 'Car lessons'],
            ['30 min', 'Scooter lessons'],
            ['3 hrs', 'Free reschedule'],
          ].map(([big, small]) => (
            <div
              key={small}
              className="rounded-xl border border-white/20 border-b-2 border-b-[#c27d38] bg-white/10 px-3 py-3 transition duration-200 hover:border-[#e6b47e]/60 hover:bg-white/15"
            >
              <p className="font-display text-xl font-bold text-white">{big}</p>
              <p className="mt-0.5 text-xs text-navy-100">{small}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="relative flex items-center justify-center bg-[#f6f7f4] p-6">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-sm space-y-5 rounded-2xl border-2 border-navy-200 bg-white p-7 shadow-lg shadow-navy-900/10 ring-1 ring-navy-100/70 transition duration-200 hover:border-navy-400 hover:shadow-xl">
          <form onSubmit={submit} className="space-y-4">
            <div className="md:hidden">
              <p className="font-display text-3xl font-bold text-navy-800">FirstGear</p>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-navy-900">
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
            <div className="space-y-2.5 border-t border-navy-100 pt-4">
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
                    className="group cursor-pointer rounded-xl border border-navy-200 bg-navy-50/60 px-3 py-2.5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-amber-500 hover:bg-amber-50/70 hover:shadow-sm active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <p className="text-sm font-bold text-navy-900 transition group-hover:text-navy-700">
                      {busyRole === role ? 'Entering...' : label}
                    </p>
                    <p className="text-[11px] text-navy-700/80">{desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <Link
            to={isRegister ? '/login' : '/register'}
            className="block text-center text-sm font-medium text-navy-700 transition hover:text-navy-900 hover:underline"
          >
            {isRegister ? 'I already have an account' : 'New learner? Register'}
          </Link>
        </div>
      </div>
    </div>
  );
}
