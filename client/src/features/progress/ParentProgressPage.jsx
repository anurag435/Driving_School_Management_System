import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import { PrinterIcon, ShieldIcon } from '../../components/Icons';
import ThemeToggle from '../../components/ThemeToggle';

const SKILL_LABELS = {
  steering: 'Steering Control',
  clutch: 'Clutch & Gear',
  traffic: 'Traffic Sense',
  parking: 'Parking & Reverse',
  signals: 'Signals & Mirrors',
};

const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

export default function ParentProgressPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/public/progress/${token}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Progress link not found'));
  }, [token]);

  return (
    <div className="min-h-screen bg-[#f6f7f4] px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="font-display flex h-10 w-10 items-center justify-center rounded-xl bg-navy-700 text-sm font-bold text-white ring-2 ring-amber-500">
              FG
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold text-navy-900">
                First<span className="italic text-amber-600">Gear</span> · Parent Progress Report
              </h1>
              <p className="text-xs text-slate-500">Read-only verified driving progress from Pune RTO school</p>
            </div>
          </div>
          <div className="no-print flex items-center gap-2">
            <ThemeToggle />
            <button onClick={() => window.print()} className="btn-outline inline-flex items-center gap-1.5 !py-1.5 text-xs">
              <PrinterIcon className="h-3.5 w-3.5" /> Print
            </button>
            <Link to="/login" className="btn !px-3 !py-1.5 text-xs">
              Login
            </Link>
          </div>
        </div>

        {error && (
          <div className="card border-red-200 bg-red-50 text-sm text-red-700">{error}</div>
        )}

        {!data && !error && (
          <div className="card py-12 text-center text-sm text-slate-500">Loading progress report...</div>
        )}

        {data && (
          <>
            <div className="card grid gap-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Learner</p>
                <p className="font-bold text-navy-900">{data.learner.name}</p>
                <p className="text-xs text-slate-500">{data.learner.maskedPhone}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Course Progress</p>
                <p className="text-2xl font-extrabold text-navy-900">
                  {data.learner.lessonsUsed}
                  <span className="text-sm font-medium text-slate-400"> / {data.learner.lessonsTotal}</span>
                </p>
                <p className="text-xs text-slate-500">{data.learner.bookedCount} upcoming booked</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Mock Test</p>
                <p className="font-bold text-navy-900">
                  {data.learner.mockTestPassed
                    ? 'Passed ✓'
                    : data.learner.mockTestScore !== undefined
                    ? `${data.learner.mockTestScore}/100`
                    : 'Pending'}
                </p>
                {data.learner.mockTestRemarks && (
                  <p className="text-[11px] text-slate-500">{data.learner.mockTestRemarks}</p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500">LL Status</p>
                <p className="font-bold text-navy-900">
                  {data.learner.hasLearnerLicence ? 'Issued ✓' : 'Pending'}
                </p>
                {data.learner.licenceInfo?.eligibleForPermanentAt && (
                  <p className="text-[11px] text-slate-500">
                    DL Test after: {formatDate(data.learner.licenceInfo.eligibleForPermanentAt)}
                  </p>
                )}
              </div>
            </div>

            <div className="card space-y-3">
              <div className="flex items-center gap-2">
                <ShieldIcon className="h-5 w-5 text-navy-700" />
                <h2 className="text-lg font-bold text-navy-900">Average Skill Ratings</h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-5">
                {Object.entries(SKILL_LABELS).map(([k, label]) => {
                  const val = data.skillAverages[k];
                  return (
                    <div key={k} className="rounded-xl border border-navy-100 bg-navy-50/40 p-3 text-center">
                      <p className="text-xs font-medium text-slate-500">{label}</p>
                      <p className="mt-1 text-xl font-extrabold text-navy-900">
                        {val !== null ? `★ ${val}` : '—'}
                      </p>
                      <p className="text-[10px] text-slate-400">out of 5</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card space-y-3">
              <h2 className="text-lg font-bold text-navy-900">Lesson Notes & Ratings</h2>
              <ul className="space-y-3">
                {data.lessons.map((l) => (
                  <li key={l._id} className="rounded-xl border border-navy-100 border-l-4 border-l-navy-700 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-navy-900">
                        {formatDate(l.startAt)} · <span className="capitalize">{l.vehicleType}</span> ({l.durationMinutes} min)
                      </p>
                      <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-navy-800">
                        {l.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Instructor: {l.instructor} · Vehicle: {l.vehicle}
                    </p>
                    {l.progressNote && (
                      <p className="mt-2 rounded-lg bg-amber-50/70 px-3 py-2 text-xs font-medium text-amber-900">
                        Instructor note: “{l.progressNote}”
                      </p>
                    )}
                    {l.skills && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {Object.entries(l.skills).map(([k, v]) => (
                          <span key={k} className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                            {SKILL_LABELS[k] || k}: {v}/5
                          </span>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
