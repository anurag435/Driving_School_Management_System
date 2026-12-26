import { useAuth } from '../../context/AuthContext';
import Enquiries from '../enquiries/Enquiries';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const isStaff = ['owner', 'office'].includes(user.role);

  return (
    <div className="min-h-screen bg-eggplant-50/40">
      <header className="border-b border-eggplant-100 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-eggplant-700 text-sm font-extrabold text-white">
              FG
            </span>
            <div>
              <p className="text-lg font-extrabold leading-tight text-eggplant-900">FirstGear</p>
              <p className="text-xs text-slate-500">Pune Driving School</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-eggplant-100 px-3 py-1 text-xs font-semibold text-eggplant-800 sm:inline">
              {user.name} · <span className="capitalize">{user.role}</span>
            </span>
            <button onClick={logout} className="btn-outline !py-1.5 text-sm">
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-6">
        {isStaff ? (
          <Enquiries />
        ) : (
          <div className="card">
            <h2 className="text-lg font-bold text-eggplant-900">Your Lessons</h2>
            <p className="mt-1 text-sm text-slate-500">Your lessons will appear here.</p>
          </div>
        )}
      </main>
    </div>
  );
}
