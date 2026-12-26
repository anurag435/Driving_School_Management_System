import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import Enquiries from '../enquiries/Enquiries';
import LessonsView from '../lessons/LessonsView';
import FleetAndLearners from '../fleet/FleetAndLearners';

const STAFF_TABS = [
  { id: 'lessons', label: 'Lessons & Booking' },
  { id: 'enquiries', label: 'Enquiries & Enrolment' },
  { id: 'fleet', label: 'Fleet & Learners' },
];

export default function Dashboard() {
  const { user, logout } = useAuth();
  const isStaff = ['owner', 'office'].includes(user.role);
  const [tab, setTab] = useState('lessons');
  const [refreshKey, setRefreshKey] = useState(0);

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  return (
    <div className="min-h-screen bg-eggplant-50/35">
      <header className="sticky top-0 z-30 border-b border-eggplant-100 bg-white/95 px-6 py-3.5 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-eggplant-700 text-sm font-extrabold text-white shadow-sm transition hover:bg-eggplant-800">
              FG
            </span>
            <div>
              <p className="font-display text-lg font-bold leading-tight text-eggplant-900">
                FirstGear
              </p>
              <p className="text-[11px] text-slate-500">Pune Driving School</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-eggplant-200 bg-eggplant-50 px-3 py-1 text-xs font-semibold text-eggplant-800 sm:inline">
              {user.name} · <span className="capitalize">{user.role}</span>
            </span>
            <button onClick={logout} className="btn-outline !py-1.5 text-sm">
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-6">
        {isStaff && (
          <nav className="flex flex-wrap gap-2 border-b border-eggplant-100 pb-3">
            {STAFF_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold transition duration-200 ${
                  tab === t.id
                    ? 'bg-eggplant-700 text-white shadow-sm'
                    : 'bg-white text-eggplant-800 ring-1 ring-eggplant-100 hover:-translate-y-0.5 hover:bg-eggplant-50 hover:ring-eggplant-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        )}

        {isStaff ? (
          tab === 'enquiries' ? (
            <Enquiries onChanged={bumpRefresh} />
          ) : tab === 'fleet' ? (
            <FleetAndLearners onChanged={bumpRefresh} />
          ) : (
            <LessonsView refreshKey={refreshKey} />
          )
        ) : (
          <LessonsView refreshKey={refreshKey} />
        )}
      </main>
    </div>
  );
}
