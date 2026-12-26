import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import Enquiries from '../enquiries/Enquiries';
import LessonsView from '../lessons/LessonsView';
import FleetAndLearners from '../fleet/FleetAndLearners';
import OwnerDashboard from '../owner/OwnerDashboard';
import { CalendarIcon, CarIcon, ClipboardIcon, ShieldIcon, UserIcon } from '../../components/Icons';
import ThemeToggle from '../../components/ThemeToggle';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const isOwner = user.role === 'owner';
  const isStaff = ['owner', 'office'].includes(user.role);
  const [tab, setTab] = useState(isOwner ? 'owner' : 'lessons');
  const [refreshKey, setRefreshKey] = useState(0);

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  const tabs = isOwner
    ? [
        { id: 'owner', label: 'Owner Dashboard', Icon: ShieldIcon },
        { id: 'lessons', label: 'Lessons & Booking', Icon: CalendarIcon },
        { id: 'enquiries', label: 'Enquiries & Enrolment', Icon: ClipboardIcon },
        { id: 'fleet', label: 'Fleet, Billing & RTO', Icon: CarIcon },
      ]
    : [
        { id: 'lessons', label: 'Lessons & Booking', Icon: CalendarIcon },
        { id: 'enquiries', label: 'Enquiries & Enrolment', Icon: ClipboardIcon },
        { id: 'fleet', label: 'Fleet, Billing & RTO', Icon: CarIcon },
      ];

  return (
    <div className="min-h-screen bg-navy-50/35">
      <header className="sticky top-0 z-30 border-b border-navy-100 border-t-2 border-t-amber-500 bg-white/95 px-6 py-3.5 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-display flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 to-navy-600 text-sm font-bold text-white shadow-sm ring-2 ring-amber-500/70 transition hover:scale-105">
              FG
            </span>
            <div>
              <p className="font-display text-lg font-bold leading-tight text-navy-900">
                First<span className="italic text-amber-600">Gear</span>
              </p>
              <p className="text-[11px] text-slate-500">Pune Driving School</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <span className="hidden items-center gap-1.5 rounded-full border border-navy-200 bg-navy-50 px-3 py-1 text-xs font-semibold text-navy-800 sm:inline-flex">
              <UserIcon className="h-3.5 w-3.5 text-navy-600" />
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
          <nav className="no-print flex flex-wrap gap-2 border-b border-navy-100 pb-3">
            {tabs.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition duration-200 ${
                  tab === id
                    ? 'bg-navy-700 text-white shadow-sm'
                    : 'bg-white text-navy-800 ring-1 ring-navy-100 hover:-translate-y-0.5 hover:bg-navy-50 hover:ring-navy-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </nav>
        )}

        {isStaff ? (
          tab === 'owner' && isOwner ? (
            <OwnerDashboard refreshKey={refreshKey} />
          ) : tab === 'enquiries' ? (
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
