import { useAuth } from '../../context/AuthContext';
import Enquiries from '../enquiries/Enquiries';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const isStaff = ['owner', 'office'].includes(user.role);

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
        <p className="text-xl font-extrabold">FirstGear</p>
        <div className="flex items-center gap-4">
          <span className="text-sm">{user.name} · <span className="capitalize">{user.role}</span></span>
          <button onClick={logout} className="cursor-pointer rounded-lg bg-white/10 px-3 py-2 text-sm hover:bg-white/20">
            Log out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-6">
        {isStaff ? <Enquiries /> : <p className="card">Your lessons will appear here.</p>}
      </main>
    </div>
  );
}