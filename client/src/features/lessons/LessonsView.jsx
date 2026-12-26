import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

const STATUS_BADGE = {
  booked: 'bg-eggplant-100 text-eggplant-800 ring-1 ring-eggplant-200',
  completed: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

const REASON_TEXT = {
  past: 'Past time',
  instructor_busy: 'Instructor busy',
  vehicle_busy: 'Vehicle busy',
  instructor_and_vehicle_busy: 'Both busy',
};

const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

const tomorrowIstDate = () => {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000;
  const d = new Date(istMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
};

const formatDateTimeIst = (iso) =>
  new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const formatTimeIst = (iso) =>
  new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  });

function SlotGrid({ slots, selectedStart, onSelect, loading }) {
  if (loading) {
    return <p className="py-6 text-center text-sm text-slate-500">Checking 15-min slots...</p>;
  }
  if (slots.length === 0) {
    return <p className="py-6 text-center text-sm text-slate-500">Pick a date, vehicle, and instructor.</p>;
  }
  return (
    <div className="grid max-h-60 grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6">
      {slots.map((s) => {
        const active = selectedStart === s.startAt;
        return (
          <button
            key={s.startAt}
            type="button"
            disabled={!s.available}
            title={s.available ? `Start at ${s.label} IST` : REASON_TEXT[s.reason] || 'Unavailable'}
            onClick={() => onSelect(s.startAt)}
            className={`cursor-pointer rounded-lg border px-2 py-2 text-xs font-semibold transition duration-150 ${
              active
                ? 'border-eggplant-800 bg-eggplant-700 text-white shadow-sm'
                : s.available
                ? 'border-eggplant-200 bg-white text-eggplant-900 hover:-translate-y-0.5 hover:border-eggplant-500 hover:bg-eggplant-50 hover:shadow-sm'
                : 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 line-through'
            }`}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

export default function LessonsView({ refreshKey = 0 }) {
  const { user } = useAuth();
  const isStaff = ['owner', 'office'].includes(user.role);
  const isInstructor = user.role === 'instructor';
  const isLearner = user.role === 'learner';
  const canBook = isStaff || isLearner;

  const [meta, setMeta] = useState({ instructors: [], vehicles: [], learner: null, learners: [] });
  const [lessons, setLessons] = useState([]);
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Booking form state
  const [learnerId, setLearnerId] = useState('');
  const [vehicleType, setVehicleType] = useState('car');
  const [vehicleId, setVehicleId] = useState('');
  const [instructorId, setInstructorId] = useState('');
  const [date, setDate] = useState(tomorrowIstDate);
  const [notes, setNotes] = useState('');
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedStart, setSelectedStart] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

  // Move / reschedule modal state
  const [moving, setMoving] = useState(null);
  const [moveDate, setMoveDate] = useState(tomorrowIstDate);
  const [moveVehicleId, setMoveVehicleId] = useState('');
  const [moveInstructorId, setMoveInstructorId] = useState('');
  const [moveSlots, setMoveSlots] = useState([]);
  const [moveStart, setMoveStart] = useState('');
  const [moveSlotsLoading, setMoveSlotsLoading] = useState(false);
  const [moveBusy, setMoveBusy] = useState(false);

  const fail = (err) =>
    setError(
      err.response?.data?.message ||
        (err.response ? `Request failed (${err.response.status})` : 'Cannot reach the server')
    );

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  const loadAll = useCallback(async () => {
    try {
      const [metaRes, lessonsRes] = await Promise.all([
        api.get('/lessons/meta'),
        api.get('/lessons'),
      ]);
      const m = metaRes.data;
      setMeta(m);
      setLessons(lessonsRes.data);
      setInstructorId((prev) => prev || m.instructors[0]?._id || '');
      if (isStaff) {
        setLearnerId((prev) => prev || m.learners[0]?._id || '');
      }
    } catch (err) {
      fail(err);
    }
  }, [isStaff]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshKey]);

  const filteredVehicles = useMemo(
    () => meta.vehicles.filter((v) => v.type === vehicleType),
    [meta.vehicles, vehicleType]
  );

  useEffect(() => {
    if (!filteredVehicles.some((v) => v._id === vehicleId)) {
      setVehicleId(filteredVehicles[0]?._id || '');
    }
  }, [filteredVehicles, vehicleId]);

  const loadAvailability = useCallback(async () => {
    if (!canBook || !date || !vehicleType || !instructorId || !vehicleId) {
      setSlots([]);
      return;
    }
    setSlotsLoading(true);
    setSelectedStart('');
    try {
      const res = await api.get('/lessons/availability', {
        params: { date, vehicleType, instructorId, vehicleId },
      });
      setSlots(res.data.slots);
    } catch (err) {
      fail(err);
    } finally {
      setSlotsLoading(false);
    }
  }, [canBook, date, vehicleType, instructorId, vehicleId]);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  // Availability for Move modal
  useEffect(() => {
    if (!moving || !moveDate || !moveVehicleId || !moveInstructorId) {
      setMoveSlots([]);
      return;
    }
    const v = meta.vehicles.find((item) => item._id === moveVehicleId);
    if (!v) return;
    setMoveSlotsLoading(true);
    setMoveStart('');
    api
      .get('/lessons/availability', {
        params: {
          date: moveDate,
          vehicleType: v.type,
          instructorId: moveInstructorId,
          vehicleId: moveVehicleId,
          excludeLessonId: moving._id,
        },
      })
      .then((res) => setMoveSlots(res.data.slots))
      .catch(fail)
      .finally(() => setMoveSlotsLoading(false));
  }, [moving, moveDate, moveVehicleId, moveInstructorId, meta.vehicles]);

  const book = async (e) => {
    e.preventDefault();
    if (!selectedStart) return setError('Please select a 15-minute start slot first.');
    setError('');
    setBookingBusy(true);
    try {
      const payload = { instructorId, vehicleId, startAt: selectedStart, notes };
      if (isStaff) payload.learnerId = learnerId;
      await api.post('/lessons', payload);
      setNotes('');
      setSelectedStart('');
      flash('Lesson booked atomically with 15-min slot locks.');
      await loadAll();
      await loadAvailability();
    } catch (err) {
      fail(err);
    } finally {
      setBookingBusy(false);
    }
  };

  const openMove = (lesson) => {
    const istMs = new Date(lesson.startAt).getTime() + 5.5 * 60 * 60 * 1000;
    const d = new Date(istMs);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}`;
    setMoving(lesson);
    setMoveDate(key);
    setMoveVehicleId(lesson.vehicle?._id || '');
    setMoveInstructorId(lesson.instructor?._id || '');
    setMoveStart('');
  };

  const submitMove = async () => {
    if (!moving || !moveStart) return;
    setError('');
    setMoveBusy(true);
    try {
      await api.patch(`/lessons/${moving._id}/move`, {
        startAt: moveStart,
        vehicleId: moveVehicleId,
        instructorId: moveInstructorId,
      });
      setMoving(null);
      flash('Lesson moved successfully.');
      await loadAll();
      await loadAvailability();
    } catch (err) {
      fail(err);
    } finally {
      setMoveBusy(false);
    }
  };

  const cancel = async (lesson) => {
    const msLeft = new Date(lesson.startAt).getTime() - Date.now();
    const under3h = msLeft < THREE_HOURS_MS;
    const promptMsg = under3h
      ? 'This lesson starts in UNDER 3 HOURS.\nCancelling now WILL STILL COUNT as 1 used lesson in your package.\n\nProceed with cancellation?'
      : 'Cancel this lesson? Since it is more than 3 hours away, your lesson credit will be kept.';
    if (!window.confirm(promptMsg)) return;
    setError('');
    try {
      const res = await api.post(`/lessons/${lesson._id}/cancel`);
      flash(res.data.message);
      await loadAll();
      await loadAvailability();
    } catch (err) {
      fail(err);
    }
  };

  const complete = async (lesson) => {
    setError('');
    try {
      await api.post(`/lessons/${lesson._id}/complete`);
      flash('Lesson marked as completed and credited.');
      await loadAll();
    } catch (err) {
      fail(err);
    }
  };

  const shownLessons = lessons.filter((l) => {
    if (filterStatus !== 'all' && l.status !== filterStatus) return false;
    if (filterDate) {
      const istMs = new Date(l.startAt).getTime() + 5.5 * 60 * 60 * 1000;
      const d = new Date(istMs);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
        d.getUTCDate()
      ).padStart(2, '0')}`;
      if (key !== filterDate) return false;
    }
    return true;
  });

  const counts = {
    booked: lessons.filter((l) => l.status === 'booked').length,
    completed: lessons.filter((l) => l.status === 'completed').length,
    cancelled: lessons.filter((l) => l.status === 'cancelled').length,
  };

  const learnerRemaining = meta.learner
    ? Math.max(0, meta.learner.lessonsTotal - meta.learner.lessonsUsed - counts.booked)
    : null;

  return (
    <div className="space-y-6">
      {/* Stats Strip */}
      <div className="grid gap-4 sm:grid-cols-4">
        {isLearner && meta.learner ? (
          <>
            <div className="card border-t-4 border-t-eggplant-700 hover:-translate-y-0.5">
              <p className="text-sm font-medium text-slate-500">Package left</p>
              <p className="mt-1 text-3xl font-extrabold text-eggplant-900">
                {learnerRemaining}
                <span className="ml-1 text-base font-medium text-slate-400">
                  / {meta.learner.lessonsTotal}
                </span>
              </p>
            </div>
            <div className="card border-t-4 border-t-eggplant-500 hover:-translate-y-0.5">
              <p className="text-sm font-medium text-slate-500">Booked</p>
              <p className="mt-1 text-3xl font-extrabold text-eggplant-900">{counts.booked}</p>
            </div>
            <div className="card border-t-4 border-t-emerald-500 hover:-translate-y-0.5">
              <p className="text-sm font-medium text-slate-500">Completed / used</p>
              <p className="mt-1 text-3xl font-extrabold text-eggplant-900">{meta.learner.lessonsUsed}</p>
            </div>
            <div className="card border-t-4 border-t-slate-400 hover:-translate-y-0.5">
              <p className="text-sm font-medium text-slate-500">Cancelled</p>
              <p className="mt-1 text-3xl font-extrabold text-eggplant-900">{counts.cancelled}</p>
            </div>
          </>
        ) : (
          <>
            {[
              ['Total lessons', lessons.length, 'border-t-eggplant-700'],
              ['Upcoming booked', counts.booked, 'border-t-eggplant-500'],
              ['Completed', counts.completed, 'border-t-emerald-500'],
              ['Cancelled', counts.cancelled, 'border-t-slate-400'],
            ].map(([label, value, border]) => (
              <div key={label} className={`card border-t-4 ${border} hover:-translate-y-0.5`}>
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <p className="mt-1 text-3xl font-extrabold text-eggplant-900">{value}</p>
              </div>
            ))}
          </>
        )}
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          {notice}
        </p>
      )}

      {isLearner && !meta.learner && (
        <div className="card border-amber-200 bg-amber-50 text-sm text-amber-900">
          Your account is not linked to an enrolled learner package yet. Please ask the office to enrol you, or use the quick <strong>Learner</strong> demo login to test booking immediately.
        </div>
      )}

      <div className={`grid items-start gap-6 ${canBook ? 'lg:grid-cols-[410px_1fr]' : ''}`}>
        {canBook && (
          <form onSubmit={book} className="card space-y-4">
            <div>
              <h2 className="text-lg font-bold text-eggplant-900">Book a lesson</h2>
              <p className="text-xs text-slate-500">
                6:00 AM – 8:00 PM IST · Car 45 min · Scooter 30 min · 15-min slot lock
              </p>
            </div>

            {isStaff && (
              <label className="block text-sm font-medium text-slate-700">
                Learner
                <select
                  required
                  className="input mt-1 font-normal"
                  value={learnerId}
                  onChange={(e) => setLearnerId(e.target.value)}
                >
                  {meta.learners.length === 0 && <option value="">No enrolled learners yet</option>}
                  {meta.learners.map((l) => (
                    <option key={l._id} value={l._id}>
                      {l.name} ({l.lessonsTotal - l.lessonsUsed} left)
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="grid grid-cols-2 gap-2">
              {[
                ['car', 'Car', '45 min · 3 slots'],
                ['scooter', 'Scooter', '30 min · 2 slots'],
              ].map(([t, label, sub]) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setVehicleType(t)}
                  className={`cursor-pointer rounded-xl border px-3 py-2.5 text-left transition duration-200 ${
                    vehicleType === t
                      ? 'border-eggplant-700 bg-eggplant-700 text-white shadow-sm'
                      : 'border-eggplant-200 bg-white text-eggplant-900 hover:border-eggplant-500 hover:bg-eggplant-50'
                  }`}
                >
                  <p className="text-sm font-bold">{label}</p>
                  <p className={`text-[11px] ${vehicleType === t ? 'text-eggplant-100' : 'text-slate-500'}`}>
                    {sub}
                  </p>
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">
                Vehicle
                <select
                  required
                  className="input mt-1 text-sm font-normal"
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                >
                  {filteredVehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.name} ({v.transmission})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Instructor
                <select
                  required
                  className="input mt-1 text-sm font-normal"
                  value={instructorId}
                  onChange={(e) => setInstructorId(e.target.value)}
                >
                  {meta.instructors.map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block text-sm font-medium text-slate-700">
              Date
              <input
                required
                type="date"
                className="input mt-1 font-normal"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Available start times</span>
                <span className="text-[11px] text-slate-400">
                  {slots.filter((s) => s.available).length} open
                </span>
              </div>
              <SlotGrid
                slots={slots}
                selectedStart={selectedStart}
                onSelect={setSelectedStart}
                loading={slotsLoading}
              />
            </div>

            <input
              className="input text-sm"
              placeholder="Lesson focus / pickup note (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <button
              disabled={bookingBusy || !selectedStart || (isLearner && !meta.learner)}
              className="btn w-full"
            >
              {bookingBusy
                ? 'Booking...'
                : selectedStart
                ? `Confirm ${vehicleType} · ${formatTimeIst(selectedStart)}`
                : 'Select a slot to book'}
            </button>
            <p className="text-center text-[11px] text-slate-500">
              Free move anytime · Cancelling under 3 hours still counts as 1 used lesson.
            </p>
          </form>
        )}

        {/* Lesson List */}
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-eggplant-900">
              {isInstructor ? 'My assigned schedule' : isLearner ? 'My lessons' : 'All lessons'}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="date"
                aria-label="Filter lessons by date"
                className="rounded-lg border border-eggplant-200 bg-white px-2.5 py-1 text-xs text-eggplant-900 outline-none transition hover:border-eggplant-400 focus:border-eggplant-600"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
              />
              {filterDate && (
                <button
                  type="button"
                  onClick={() => setFilterDate('')}
                  className="cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-eggplant-50 hover:text-eggplant-800"
                >
                  Clear
                </button>
              )}
              {['all', 'booked', 'completed', 'cancelled'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFilterStatus(s)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                    filterStatus === s
                      ? 'bg-eggplant-700 text-white'
                      : 'bg-eggplant-50 text-eggplant-800 hover:bg-eggplant-100'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {shownLessons.length === 0 && (
            <p className="py-10 text-center text-sm text-slate-500">No lessons found for this filter.</p>
          )}

          <ul className="divide-y divide-eggplant-50">
            {shownLessons.map((lesson) => {
              const under3h =
                lesson.status === 'booked' &&
                new Date(lesson.startAt).getTime() - Date.now() < THREE_HOURS_MS;
              return (
                <li
                  key={lesson._id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl px-2 py-4 transition hover:bg-eggplant-50/60"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-eggplant-900">
                        {formatDateTimeIst(lesson.startAt)} – {formatTimeIst(lesson.endAt)}
                      </p>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[lesson.status]}`}
                      >
                        {lesson.status}
                      </span>
                      {lesson.countedOnCancel && (
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                          Late cancel (counted)
                        </span>
                      )}
                      {under3h && (
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                          &lt; 3h left
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600">
                      <span className="capitalize font-medium text-eggplant-800">
                        {lesson.vehicleType} ({lesson.durationMinutes} min)
                      </span>
                      {' · '}
                      {lesson.vehicle?.name} ({lesson.vehicle?.registrationNo})
                    </p>
                    <p className="text-xs text-slate-500">
                      Instructor: <strong className="text-slate-700">{lesson.instructor?.name}</strong>
                      {' · '}
                      Learner: <strong className="text-slate-700">{lesson.learner?.name}</strong>
                      {lesson.learner?.pickupAddress ? ` · ${lesson.learner.pickupAddress}` : ''}
                    </p>
                    {lesson.notes && (
                      <p className="text-xs italic text-eggplant-700">“{lesson.notes}”</p>
                    )}
                  </div>

                  {lesson.status === 'booked' && (
                    <div className="flex flex-wrap items-center gap-2">
                      {(isStaff || isInstructor) && (
                        <button
                          onClick={() => complete(lesson)}
                          className="cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:-translate-y-0.5 hover:bg-emerald-100 hover:shadow-sm"
                        >
                          Mark complete
                        </button>
                      )}
                      {canBook && (
                        <>
                          <button
                            onClick={() => openMove(lesson)}
                            className="btn-outline !px-3 !py-1.5 text-xs"
                          >
                            Move
                          </button>
                          <button
                            onClick={() => cancel(lesson)}
                            className="cursor-pointer rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:-translate-y-0.5 hover:bg-red-50 hover:text-red-700"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Move / Reschedule Modal */}
      {moving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-eggplant-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-eggplant-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-eggplant-900">Move lesson</h3>
                <p className="text-xs text-slate-500">
                  Current: {formatDateTimeIst(moving.startAt)} · {moving.vehicle?.name}
                </p>
              </div>
              <button
                onClick={() => setMoving(null)}
                className="cursor-pointer rounded-lg px-2 py-1 text-slate-500 transition hover:bg-eggplant-50 hover:text-eggplant-900"
              >
                ✕
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-slate-700">
                Date
                <input
                  type="date"
                  className="input mt-1 !p-2 text-xs font-normal"
                  value={moveDate}
                  onChange={(e) => setMoveDate(e.target.value)}
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Vehicle
                <select
                  className="input mt-1 !p-2 text-xs font-normal"
                  value={moveVehicleId}
                  onChange={(e) => setMoveVehicleId(e.target.value)}
                >
                  {meta.vehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.name} ({v.type})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Instructor
                <select
                  className="input mt-1 !p-2 text-xs font-normal"
                  value={moveInstructorId}
                  onChange={(e) => setMoveInstructorId(e.target.value)}
                >
                  {meta.instructors.map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <SlotGrid
              slots={moveSlots}
              selectedStart={moveStart}
              onSelect={setMoveStart}
              loading={moveSlotsLoading}
            />

            <div className="flex justify-end gap-2 border-t border-eggplant-100 pt-3">
              <button onClick={() => setMoving(null)} className="btn-outline !py-2 text-sm">
                Keep current
              </button>
              <button
                disabled={moveBusy || !moveStart}
                onClick={submitMove}
                className="btn !py-2 text-sm"
              >
                {moveBusy ? 'Moving...' : 'Confirm move'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
