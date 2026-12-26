import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function NotificationBell({ refreshKey = 0 }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    let active = true;
    const isStaff = ['owner', 'office'].includes(user?.role);

    Promise.all([
      api.get('/lessons').catch(() => ({ data: [] })),
      isStaff ? api.get('/lessons/meta').catch(() => ({ data: { learners: [] } })) : Promise.resolve({ data: { learners: [] } }),
    ]).then(([lessonsRes, metaRes]) => {
      if (!active) return;
      const list = [];
      const now = Date.now();
      const soonMs = 24 * 60 * 60 * 1000;

      for (const l of lessonsRes.data || []) {
        if (l.status !== 'booked') continue;
        const diff = new Date(l.startAt).getTime() - now;
        if (diff > 0 && diff <= soonMs) {
          const hrs = Math.max(1, Math.round(diff / (60 * 60 * 1000)));
          list.push({
            id: `lesson-${l._id}`,
            kind: diff < 3 * 60 * 60 * 1000 ? 'warn' : 'info',
            title: `Lesson in ~${hrs}h`,
            detail: `${l.learner?.name || 'Learner'} · ${l.vehicleType} (${l.vehicle?.registrationNo || ''})`,
          });
        }
      }

      if (isStaff) {
        for (const learner of metaRes.data?.learners || []) {
          if (learner.licenceInfo?.state === 'expiring_soon') {
            list.push({
              id: `ll-exp-${learner._id}`,
              kind: 'warn',
              title: `LL expires in ${learner.licenceInfo.daysUntilExpiry}d`,
              detail: `${learner.name} needs permanent DL test booking`,
            });
          } else if (learner.licenceInfo?.state === 'expired') {
            list.push({
              id: `ll-gone-${learner._id}`,
              kind: 'danger',
              title: 'LL Expired',
              detail: `${learner.name} must renew Learner's Licence`,
            });
          }
          if ((learner.balanceDue || 0) > 0) {
            list.push({
              id: `due-${learner._id}`,
              kind: 'info',
              title: `Fee due: ₹${Number(learner.balanceDue).toLocaleString('en-IN')}`,
              detail: `${learner.name} (${learner.course})`,
            });
          }
        }
      }

      setAlerts(list.slice(0, 8));
    });

    return () => {
      active = false;
    };
  }, [user?.role, refreshKey]);

  const badgeTone = {
    danger: 'border-red-200 bg-red-50 text-red-800',
    warn: 'border-amber-200 bg-amber-50 text-amber-900',
    info: 'border-navy-200 bg-navy-50 text-navy-900',
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        title="Reminders & Alerts"
        className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-navy-200 bg-white text-navy-700 transition hover:-translate-y-0.5 hover:border-navy-500 hover:bg-navy-50"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {alerts.length > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c27d38] px-1 text-[10px] font-bold text-white shadow-xs">
            {alerts.length}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="animate-toast-in absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-navy-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-navy-100 bg-navy-50/70 px-4 py-2.5">
              <p className="text-xs font-bold tracking-wide text-navy-900 uppercase">
                Reminders & Alerts ({alerts.length})
              </p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="cursor-pointer text-xs text-slate-500 hover:text-navy-900"
              >
                ✕
              </button>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto p-3">
              {alerts.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">All caught up! No urgent alerts.</p>
              ) : (
                alerts.map((a) => (
                  <div
                    key={a.id}
                    className={`rounded-xl border px-3 py-2 text-xs ${badgeTone[a.kind] || badgeTone.info}`}
                  >
                    <p className="font-bold">{a.title}</p>
                    <p className="mt-0.5 opacity-80">{a.detail}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
