import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import Enquiries from '../enquiries/Enquiries';
import LessonsView from '../lessons/LessonsView';
import FleetAndLearners from '../fleet/FleetAndLearners';
import OwnerDashboard from '../owner/OwnerDashboard';
import LearnersView from '../learners/LearnersView';
import { CalendarIcon, CarIcon, ClipboardIcon, ShieldIcon, UserIcon } from '../../components/Icons';
import ThemeToggle from '../../components/ThemeToggle';
import NotificationBell from '../../components/NotificationBell';

const SUBTITLES = {
  owner: 'Income, dues, conversion, and monthly summary',
  learners: 'All joined students, fees, and licence progress',
  lessons: 'Book, move, cancel, and track daily classes',
  enquiries: 'Track calls, walk-ins, and trial lessons',
  fleet: 'Cars, scooters, breakdowns, and leave blocks',
  schedule: 'Your upcoming and past assigned classes',
  timeline: '6 AM to 8 PM daily schedule view',
  rto: 'Your licence steps, signature, and GST bills',
};

export default function Dashboard() {
  const { user, logout } = useAuth();
  const role = user.role;
  const isOwner = role === 'owner';
  const isStaff = role === 'owner' || role === 'office';

  const tabs = isOwner
    ? [
        { id: 'owner', label: 'Overview', Icon: ShieldIcon },
        { id: 'learners', label: 'Learners', Icon: UserIcon },
        { id: 'lessons', label: 'Lessons & Booking', Icon: CalendarIcon },
        { id: 'enquiries', label: 'Enquiries', Icon: ClipboardIcon },
        { id: 'fleet', label: 'Fleet & Blocks', Icon: CarIcon },
      ]
    : role === 'office'
    ? [
        { id: 'learners', label: 'Learners', Icon: UserIcon },
        { id: 'lessons', label: 'Lessons & Booking', Icon: CalendarIcon },
        { id: 'enquiries', label: 'Enquiries', Icon: ClipboardIcon },
        { id: 'fleet', label: 'Fleet & Blocks', Icon: CarIcon },
      ]
    : role === 'instructor'
    ? [
        { id: 'schedule', label: 'My Schedule', Icon: CalendarIcon },
        { id: 'timeline', label: 'Day Timeline', Icon: ClipboardIcon },
      ]
    : [
        { id: 'lessons', label: 'Lessons & Booking', Icon: CalendarIcon },
        { id: 'rto', label: 'Progress & Bills', Icon: ShieldIcon },
      ];

  const [tab, setTab] = useState(tabs[0].id);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const bumpRefresh = () => setRefreshKey((k) => k + 1);
  const activeLabel = tabs.find((t) => t.id === tab)?.label || 'Dashboard';

  const selectTab = (id) => {
    setTab(id);
    setSidebarOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-[#f6f7f4]">
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-navy-200 bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-navy-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="font-display flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-800 to-navy-500 text-sm font-bold text-white shadow-sm ring-2 ring-[#c27d38]/70">
              FG
            </span>
            <div>
              <p className="font-display text-lg font-bold leading-tight text-navy-900">
                First<span className="italic text-[#c27d38]">Gear</span>
              </p>
              <p className="text-[11px] text-slate-500">Pune Driving School</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-navy-50 lg:hidden"
          >
            ✕
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {tabs.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => selectTab(id)}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition duration-150 ${
                  active
                    ? 'bg-navy-700 text-white shadow-sm'
                    : 'text-navy-800 hover:bg-navy-50 hover:text-navy-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-navy-100 p-4">
          <div className="rounded-xl border border-navy-100 bg-navy-50/60 p-3">
            <p className="truncate text-xs font-bold text-navy-900">{user.name}</p>
            <p className="text-[11px] capitalize text-slate-500">{role}</p>
            <button onClick={logout} className="btn-outline mt-2.5 w-full !py-1.5 text-xs">
              Log out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-navy-200 border-t-2 border-t-[#c27d38] bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-navy-200 bg-white text-navy-800 hover:bg-navy-50 lg:hidden"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                  <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
                </svg>
              </button>
              <div>
                <p className="font-display text-lg font-bold leading-tight text-navy-900">
                  {activeLabel}
                </p>
                <p className="hidden text-[11px] text-slate-500 sm:block">
                  {SUBTITLES[tab] || 'Pune Driving School'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <NotificationBell refreshKey={refreshKey} />
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
          {isStaff ? (
            tab === 'owner' && isOwner ? (
              <OwnerDashboard refreshKey={refreshKey} />
            ) : tab === 'learners' ? (
              <LearnersView refreshKey={refreshKey} onChanged={bumpRefresh} />
            ) : tab === 'enquiries' ? (
              <Enquiries onChanged={bumpRefresh} />
            ) : tab === 'fleet' ? (
              <FleetAndLearners onChanged={bumpRefresh} />
            ) : (
              <LessonsView refreshKey={refreshKey} />
            )
          ) : role === 'instructor' ? (
            <LessonsView
              refreshKey={refreshKey}
              initialViewMode={tab === 'timeline' ? 'timeline' : 'list'}
              dedicatedViewMode
            />
          ) : (
            <LessonsView
              refreshKey={refreshKey}
              learnerSection={tab === 'rto' ? 'rto' : 'booking'}
              onOpenSection={(s) => selectTab(s === 'rto' ? 'rto' : 'lessons')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
