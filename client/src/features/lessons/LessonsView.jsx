import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import ConfirmModal from '../../components/ConfirmModal';
import SignaturePad from '../../components/SignaturePad';
import GstBillModal from '../payments/GstBillModal';
import PaymentGatewayModal from '../payments/PaymentGatewayModal';
import PracticeTestCard from './PracticeTestCard';
import { useToast } from '../../components/Toast';
import TimelineGrid from './TimelineGrid';
import {
  CalendarIcon,
  CopyIcon,
  ListIcon,
  PrinterIcon,
  ShieldIcon,
} from '../../components/Icons';

const STATUS_BADGE = {
  booked: 'bg-navy-100 text-navy-800 ring-1 ring-navy-200',
  completed: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

const CARD_ACCENT = {
  booked: 'border-navy-200 border-l-navy-700 bg-white',
  completed: 'border-emerald-200 border-l-emerald-600 bg-emerald-50/20',
  cancelled: 'border-slate-200 border-l-slate-400 bg-slate-50/40',
  lateCancelled: 'border-amber-200 border-l-amber-500 bg-amber-50/25',
};

const REASON_TEXT = {
  past: 'Past time',
  maintenance_or_leave: 'Blocked (service / leave)',
  instructor_busy: 'Instructor busy',
  vehicle_busy: 'Vehicle busy',
  instructor_and_vehicle_busy: 'Both busy',
};

const SKILL_FIELDS = [
  ['steering', 'Steering'],
  ['clutch', 'Clutch & Gear'],
  ['traffic', 'Traffic'],
  ['parking', 'Parking'],
  ['signals', 'Signals'],
];

const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
const formatInr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const todayIstDate = () => {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
  const d = new Date(istMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
};

const tomorrowIstDate = () => {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000;
  const d = new Date(istMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
};

const formatSlotLabel = (hhmm) => {
  const [hStr, mStr] = (hhmm || '').split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12}:${mStr} ${suffix}`;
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

const formatDateShort = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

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
    return (
      <p className="py-6 text-center text-sm text-slate-500">
        Pick a date, vehicle, and instructor.
      </p>
    );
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
            title={s.available ? `Start at ${formatSlotLabel(s.label)}` : REASON_TEXT[s.reason] || 'Unavailable'}
            onClick={() => onSelect(s.startAt)}
            className={`cursor-pointer rounded-lg border px-1.5 py-2 text-[11px] font-semibold transition duration-150 ${
              active
                ? 'border-navy-800 bg-navy-700 text-white shadow-sm'
                : s.available
                ? 'border-navy-200 bg-white text-navy-900 hover:-translate-y-0.5 hover:border-navy-500 hover:bg-navy-50 hover:shadow-sm'
                : s.reason === 'maintenance_or_leave'
                ? 'cursor-not-allowed border-amber-200 bg-amber-50 text-amber-700 line-through'
                : 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 line-through'
            }`}
          >
            {formatSlotLabel(s.label)}
          </button>
        );
      })}
    </div>
  );
}

export default function LessonsView({
  refreshKey = 0,
  initialViewMode,
  learnerSection,
  dedicatedViewMode = false,
  onOpenSection,
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isStaff = ['owner', 'office'].includes(user.role);
  const isInstructor = user.role === 'instructor';
  const isLearner = user.role === 'learner';
  const canBook = isStaff || isLearner;

  const [meta, setMeta] = useState({ instructors: [], vehicles: [], learner: null, learners: [] });
  const [lessons, setLessons] = useState([]);
  const [myPayments, setMyPayments] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [viewMode, setViewMode] = useState(initialViewMode || 'list');
  const [timelineDate, setTimelineDate] = useState(tomorrowIstDate);
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [activeBill, setActiveBill] = useState(null);
  const [payingOnline, setPayingOnline] = useState(null);
  const [showSignCard, setShowSignCard] = useState(false);

  const [ratingTarget, setRatingTarget] = useState(null);
  const [ratingMode, setRatingMode] = useState('complete');
  const [progressNote, setProgressNote] = useState('');
  const [skills, setSkills] = useState({ steering: 4, clutch: 4, traffic: 4, parking: 4, signals: 4 });
  const [ratingBusy, setRatingBusy] = useState(false);

  const [learnerId, setLearnerId] = useState('');
  const [vehicleType, setVehicleType] = useState('car');
  const [vehicleId, setVehicleId] = useState('');
  const [preferFemale, setPreferFemale] = useState(false);
  const [instructorId, setInstructorId] = useState('');
  const [date, setDate] = useState(tomorrowIstDate);
  const [notes, setNotes] = useState('');
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedStart, setSelectedStart] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

  const [moving, setMoving] = useState(null);
  const [moveDate, setMoveDate] = useState(tomorrowIstDate);
  const [moveVehicleId, setMoveVehicleId] = useState('');
  const [moveInstructorId, setMoveInstructorId] = useState('');
  const [moveSlots, setMoveSlots] = useState([]);
  const [moveStart, setMoveStart] = useState('');
  const [moveSlotsLoading, setMoveSlotsLoading] = useState(false);
  const [moveBusy, setMoveBusy] = useState(false);

  const fail = useCallback(
    (err) =>
      showToast(
        err.response?.data?.message ||
          (err.response ? `Request failed (${err.response.status})` : 'Cannot reach the server'),
        'error'
      ),
    [showToast]
  );

  const loadAll = useCallback(async () => {
    try {
      const reqs = [api.get('/lessons/meta'), api.get('/lessons')];
      if (!isLearner) reqs.push(api.get('/lessons/blocks'));
      else reqs.push(api.get('/payments'));
      const [metaRes, lessonsRes, thirdRes] = await Promise.all(reqs);
      const m = metaRes.data;
      setMeta(m);
      setLessons(lessonsRes.data);
      if (!isLearner) setBlocks(thirdRes.data);
      else {
        setMyPayments(thirdRes.data);
        if (m.learner?.prefersFemaleInstructor) setPreferFemale(true);
      }
      setInstructorId((prev) => prev || m.instructors[0]?._id || '');
      if (isStaff) {
        setLearnerId((prev) => prev || m.learners[0]?._id || '');
      }
    } catch (err) {
      fail(err);
    }
  }, [isStaff, isLearner, fail]);

  useEffect(() => {
    if (initialViewMode) setViewMode(initialViewMode);
  }, [initialViewMode]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshKey]);

  const filteredVehicles = useMemo(
    () => meta.vehicles.filter((v) => v.type === vehicleType),
    [meta.vehicles, vehicleType]
  );

  const filteredInstructors = useMemo(() => {
    if (!preferFemale) return meta.instructors;
    const females = meta.instructors.filter((i) => i.gender === 'female');
    return females.length > 0 ? females : meta.instructors;
  }, [meta.instructors, preferFemale]);

  useEffect(() => {
    if (!filteredVehicles.some((v) => v._id === vehicleId)) {
      setVehicleId(filteredVehicles[0]?._id || '');
    }
  }, [filteredVehicles, vehicleId]);

  useEffect(() => {
    if (!filteredInstructors.some((i) => i._id === instructorId)) {
      setInstructorId(filteredInstructors[0]?._id || '');
    }
  }, [filteredInstructors, instructorId]);

  const selectedLearnerForBooking = useMemo(() => {
    if (isLearner) return meta.learner;
    return meta.learners.find((l) => String(l._id) === String(learnerId)) || null;
  }, [isLearner, meta.learner, meta.learners, learnerId]);

  const activeDurationMinutes =
    selectedLearnerForBooking?.course === 'refresher'
      ? 60
      : vehicleType === 'scooter'
      ? 30
      : 45;

  const loadAvailability = useCallback(async () => {
    if (!canBook || !date || !vehicleType || !instructorId || !vehicleId) {
      setSlots([]);
      return;
    }
    setSlotsLoading(true);
    setSelectedStart('');
    try {
      const res = await api.get('/lessons/availability', {
        params: {
          date,
          vehicleType,
          instructorId,
          vehicleId,
          durationMinutes: activeDurationMinutes,
        },
      });
      setSlots(res.data.slots);
    } catch (err) {
      fail(err);
    } finally {
      setSlotsLoading(false);
    }
  }, [canBook, date, vehicleType, instructorId, vehicleId, activeDurationMinutes, fail]);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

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
  }, [moving, moveDate, moveVehicleId, moveInstructorId, meta.vehicles, fail]);

  const book = async (e) => {
    e.preventDefault();
    if (!selectedStart) return showToast('Please select a 15-minute start slot first.', 'warning');
    setBookingBusy(true);
    try {
      const payload = { instructorId, vehicleId, startAt: selectedStart, notes };
      if (isStaff) payload.learnerId = learnerId;
      await api.post('/lessons', payload);
      setNotes('');
      setSelectedStart('');
      showToast('Lesson booked successfully.');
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
    setMoveBusy(true);
    try {
      await api.patch(`/lessons/${moving._id}/move`, {
        startAt: moveStart,
        vehicleId: moveVehicleId,
        instructorId: moveInstructorId,
      });
      setMoving(null);
      showToast('Lesson moved successfully.');
      await loadAll();
      await loadAvailability();
    } catch (err) {
      fail(err);
    } finally {
      setMoveBusy(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    try {
      const res = await api.post(`/lessons/${cancelTarget._id}/cancel`);
      showToast(res.data.message, res.data.countedAsUsed ? 'warning' : 'success');
      setCancelTarget(null);
      await loadAll();
      await loadAvailability();
    } catch (err) {
      fail(err);
    }
  };

  const openRatingModal = (lesson, mode) => {
    setRatingTarget(lesson);
    setRatingMode(mode);
    setProgressNote(lesson.progressNote || '');
    setSkills({
      steering: lesson.skills?.steering || 4,
      clutch: lesson.skills?.clutch || 4,
      traffic: lesson.skills?.traffic || 4,
      parking: lesson.skills?.parking || 4,
      signals: lesson.skills?.signals || 4,
    });
  };

  const submitRating = async (e) => {
    e.preventDefault();
    if (!ratingTarget) return;
    setRatingBusy(true);
    try {
      if (ratingMode === 'complete') {
        await api.post(`/lessons/${ratingTarget._id}/complete`, { progressNote, skills });
        showToast('Lesson completed with skill ratings saved!');
      } else {
        await api.patch(`/lessons/${ratingTarget._id}/progress`, { progressNote, skills });
        showToast('Progress note & skill ratings updated!');
      }
      setRatingTarget(null);
      await loadAll();
    } catch (err) {
      fail(err);
    } finally {
      setRatingBusy(false);
    }
  };

  const copyReminder = async (lesson) => {
    const text = `Hi ${lesson.learner?.name}, reminder from FirstGear (Pune): your ${lesson.vehicleType} lesson (${lesson.durationMinutes} min) with ${lesson.instructor?.name} in ${lesson.vehicle?.name} (${lesson.vehicle?.registrationNo}) is on ${formatDateTimeIst(lesson.startAt)} – ${formatTimeIst(lesson.endAt)} IST. Pickup: ${lesson.learner?.pickupAddress || 'Pune'}. Free rescheduling anytime; cancelling under 3 hrs still counts as 1 lesson.`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('WhatsApp / SMS reminder copied to clipboard!');
    } catch {
      showToast('Could not copy automatically.', 'warning');
    }
  };

  const copyParentLink = async (token) => {
    if (!token) return;
    const url = `${window.location.origin}/progress/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Parent Progress Report link copied!');
    } catch {
      showToast(url, 'warning');
    }
  };

  const openBill = async (paymentId) => {
    try {
      const res = await api.get(`/payments/${paymentId}/bill`);
      setActiveBill(res.data);
    } catch (err) {
      fail(err);
    }
  };

  const saveMySignature = async (dataUrl) => {
    try {
      await api.patch('/lessons/my-signature', { signature: dataUrl });
      showToast('Your digital signature has been saved!');
      loadAll();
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

  const learnerMinReq =
    meta.learner?.course === 'two-wheeler'
      ? 8
      : meta.learner?.course === 'refresher'
      ? 1
      : 15;

  const cancelTargetUnder3h =
    cancelTarget && new Date(cancelTarget.startAt).getTime() - Date.now() < THREE_HOURS_MS;

  const licenceInfo = meta.learner?.licenceInfo;

  return (
    <div className="space-y-6">

      <div className="grid gap-4 sm:grid-cols-4">
        {isLearner && meta.learner ? (
          <>
            <div className="card border-t-4 border-t-navy-700 hover:-translate-y-0.5">
              <p className="text-sm font-medium text-slate-500">Package left</p>
              <p className="mt-1 text-3xl font-extrabold text-navy-900">
                {learnerRemaining}
                <span className="ml-1 text-base font-medium text-slate-400">
                  / {meta.learner.lessonsTotal}
                </span>
              </p>
            </div>
            <div className="card border-t-4 border-t-navy-500 hover:-translate-y-0.5">
              <p className="text-sm font-medium text-slate-500">Booked</p>
              <p className="mt-1 text-3xl font-extrabold text-navy-900">{counts.booked}</p>
            </div>
            <div className="card border-t-4 border-t-emerald-500 hover:-translate-y-0.5">
              <p className="text-sm font-medium text-slate-500">Completed / used</p>
              <p className="mt-1 text-3xl font-extrabold text-navy-900">
                {meta.learner.lessonsUsed}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSection?.('rto')}
              className="card cursor-pointer border-t-4 border-t-amber-500 text-left hover:-translate-y-0.5"
            >
              <p className="text-sm font-medium text-slate-500">Fee balance due</p>
              <p className="mt-1 text-3xl font-extrabold text-amber-700">
                {formatInr(meta.learner.balanceDue)}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-navy-600">View bills →</p>
            </button>
          </>
        ) : (
          <>
            {[
              ['Total lessons', lessons.length, 'border-t-navy-700'],
              ['Upcoming booked', counts.booked, 'border-t-navy-500'],
              ['Completed', counts.completed, 'border-t-emerald-500'],
              ['Cancelled', counts.cancelled, 'border-t-slate-400'],
            ].map(([label, value, border]) => (
              <div key={label} className={`card border-t-4 ${border} hover:-translate-y-0.5`}>
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <p className="mt-1 text-3xl font-extrabold text-navy-900">{value}</p>
              </div>
            ))}
          </>
        )}
      </div>

      {isLearner && meta.learner && (!learnerSection || learnerSection === 'rto') && (
        <div className="card space-y-3 !py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldIcon className="h-5 w-5 text-navy-700" />
              <div>
                <p className="text-sm font-bold text-navy-900">Pune RTO Licence Readiness</p>
                <p className="text-xs text-slate-500">
                  30-day wait from LL issue · 6-month LL validity · share progress with parents.
                </p>
              </div>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              {meta.learner.balanceDue > 0 && (
                <button
                  type="button"
                  onClick={() => setPayingOnline(meta.learner)}
                  className="btn !px-3 !py-1.5 text-xs"
                >
                  Pay Online ({formatInr(meta.learner.balanceDue)})
                </button>
              )}
              <button
                type="button"
                onClick={() => copyParentLink(meta.learner.parentShareToken)}
                className="btn-outline inline-flex items-center gap-1.5 !px-3 !py-1.5 text-xs"
              >
                <CopyIcon className="h-3.5 w-3.5" /> Share with Parent
              </button>
              <button
                type="button"
                onClick={() => setShowSignCard((s) => !s)}
                className="btn-outline !px-3 !py-1.5 text-xs"
              >
                {meta.learner.signature ? 'View Signature ✓' : 'Add Signature'}
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                step: '1',
                title: "Learner's Licence",
                done: !!meta.learner.hasLearnerLicence,
                sub:
                  licenceInfo?.state === 'waiting'
                    ? `30-day wait: ${licenceInfo.daysUntilEligible}d left`
                    : licenceInfo?.state === 'expiring_soon'
                    ? `Expires in ${licenceInfo.daysUntilExpiry}d`
                    : licenceInfo?.state === 'expired'
                    ? 'Expired — renew at RTO'
                    : meta.learner.hasLearnerLicence
                    ? 'Issued & verified'
                    : 'Not issued yet',
              },
              {
                step: '2',
                title: 'Practice Lessons',
                done: meta.learner.lessonsUsed >= learnerMinReq,
                sub: `${meta.learner.lessonsUsed} of ${learnerMinReq} completed`,
              },
              {
                step: '3',
                title: 'Mock & RTO Test',
                done: !!meta.learner.mockTestPassed,
                sub: meta.learner.mockTestPassed
                  ? `Passed (${meta.learner.mockTestScore ?? '—'}%)`
                  : meta.learner.mockTestScore !== undefined
                  ? `Score: ${meta.learner.mockTestScore}%`
                  : 'Pending approval',
              },
            ].map((item) => (
              <div
                key={item.step}
                className={`rounded-xl border p-3.5 ${
                  item.done
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-navy-100 bg-navy-50/40'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      item.done
                        ? 'bg-emerald-600 text-white'
                        : 'bg-navy-200 text-navy-900'
                    }`}
                  >
                    {item.done ? '✓' : item.step}
                  </span>
                  <p className="text-sm font-bold text-navy-900">{item.title}</p>
                </div>
                <p className="mt-1 pl-8 text-xs text-slate-600">{item.sub}</p>
              </div>
            ))}
          </div>

          {myPayments.length > 0 && (
            <div className="no-print flex flex-wrap items-center gap-2 border-t border-navy-100 pt-2.5 text-xs">
              <span className="font-semibold text-slate-500">My GST Bills:</span>
              {myPayments.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => openBill(p._id)}
                  className="cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 transition hover:bg-emerald-100"
                >
                  {p.invoiceNo} · {formatInr(p.totalAmount)}
                </button>
              ))}
            </div>
          )}

          {showSignCard && (
            <div className="border-t border-navy-100 pt-3">
              <SignaturePad
                initialValue={meta.learner.signature}
                label="Your Learner Digital Signature"
                onSave={saveMySignature}
              />
            </div>
          )}
        </div>
      )}

      {isLearner && meta.learner && learnerSection === 'rto' && (
        <PracticeTestCard learner={meta.learner} onSaved={loadAll} />
      )}

      {isLearner && !meta.learner && (
        <div className="card border-amber-200 bg-amber-50 text-sm text-amber-900">
          Your account is not linked to an enrolled learner package yet. Please ask the office to link your email under <strong>Fleet, Billing & RTO</strong>, or use the quick <strong>Learner</strong> demo login.
        </div>
      )}

      {(!isLearner || !learnerSection || learnerSection === 'booking') && (
      <div className={`grid items-start gap-6 ${canBook ? 'lg:grid-cols-[410px_1fr]' : ''}`}>
        {canBook && (
          <form onSubmit={book} className="no-print card space-y-4">
            <div>
              <h2 className="text-lg font-bold text-navy-900">Book a session</h2>
              <p className="text-xs text-slate-500">
                6 AM – 8 PM · Car 45 min · Scooter 30 min · Refresher 60 min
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
                [
                  'car',
                  'Car',
                  activeDurationMinutes === 60 ? '60 min · Refresher (4 slots)' : '45 min · 3 slots',
                ],
                ['scooter', 'Scooter', '30 min · 2 slots'],
              ].map(([t, label, sub]) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setVehicleType(t)}
                  className={`cursor-pointer rounded-xl border px-3 py-2.5 text-left transition duration-200 ${
                    vehicleType === t
                      ? 'border-navy-700 bg-navy-700 text-white shadow-sm'
                      : 'border-navy-200 bg-white text-navy-900 hover:border-navy-500 hover:bg-navy-50'
                  }`}
                >
                  <p className="text-sm font-bold">{label}</p>
                  <p
                    className={`text-[11px] ${
                      vehicleType === t ? 'text-navy-100' : 'text-slate-500'
                    }`}
                  >
                    {sub}
                  </p>
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs font-semibold text-amber-900">
              <input
                type="checkbox"
                className="accent-amber-600"
                checked={preferFemale}
                onChange={(e) => setPreferFemale(e.target.checked)}
              />
              Prefer woman instructor
            </label>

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
                  {filteredInstructors.map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.name} {i.gender === 'female' ? '(F)' : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Date</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDate(todayIstDate())}
                    className={`cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                      date === todayIstDate()
                        ? 'bg-navy-700 text-white'
                        : 'bg-navy-50 text-navy-800 hover:bg-navy-100'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setDate(tomorrowIstDate())}
                    className={`cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                      date === tomorrowIstDate()
                        ? 'bg-navy-700 text-white'
                        : 'bg-navy-50 text-navy-800 hover:bg-navy-100'
                    }`}
                  >
                    Tomorrow
                  </button>
                </div>
              </div>
              <input
                required
                type="date"
                className="input font-normal"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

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
          </form>
        )}

        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-navy-900">
              {isInstructor ? 'My assigned schedule' : isLearner ? 'My lessons' : 'All lessons'}
            </h2>
            <div className="no-print flex flex-wrap items-center gap-2">
              {!isLearner && !dedicatedViewMode && (
                <div className="inline-flex rounded-lg border border-navy-200 bg-navy-50/50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                      viewMode === 'list'
                        ? 'bg-navy-700 text-white shadow-xs'
                        : 'text-navy-800 hover:bg-navy-100'
                    }`}
                  >
                    <ListIcon className="h-3.5 w-3.5" /> List
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('timeline')}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                      viewMode === 'timeline'
                        ? 'bg-navy-700 text-white shadow-xs'
                        : 'text-navy-800 hover:bg-navy-100'
                    }`}
                  >
                    <CalendarIcon className="h-3.5 w-3.5" /> Timeline
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-outline inline-flex items-center gap-1.5 !px-3 !py-1 text-xs"
              >
                <PrinterIcon className="h-3.5 w-3.5" /> Print
              </button>
            </div>
          </div>

          {viewMode === 'timeline' && !isLearner ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-600">Schedule date:</label>
                <input
                  type="date"
                  className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-xs text-navy-900 outline-none focus:border-navy-600"
                  value={timelineDate}
                  onChange={(e) => setTimelineDate(e.target.value)}
                />
              </div>
              <TimelineGrid
                date={timelineDate}
                instructors={
                  isInstructor
                    ? meta.instructors.filter((i) => String(i._id) === String(user.id))
                    : meta.instructors
                }
                lessons={lessons}
                blocks={blocks}
              />
            </div>
          ) : (
            <>
              <div className="no-print flex flex-wrap items-center gap-1.5 border-b border-navy-100 pb-3">
                <input
                  type="date"
                  aria-label="Filter lessons by date"
                  className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-xs text-navy-900 outline-none transition hover:border-navy-400 focus:border-navy-600"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                />
                {filterDate && (
                  <button
                    type="button"
                    onClick={() => setFilterDate('')}
                    className="cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-navy-50 hover:text-navy-800"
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
                        ? 'bg-navy-700 text-white shadow-xs'
                        : 'bg-navy-50 text-navy-800 hover:bg-navy-100'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              {shownLessons.length === 0 && (
                <p className="py-10 text-center text-sm text-slate-500">
                  No lessons found for this filter.
                </p>
              )}

              <ul className="space-y-3">
                {shownLessons.map((lesson) => {
                  const accent = lesson.countedOnCancel
                    ? CARD_ACCENT.lateCancelled
                    : CARD_ACCENT[lesson.status];
                  const avgSkill = lesson.skills
                    ? (() => {
                        const vals = Object.values(lesson.skills).filter((v) => typeof v === 'number');
                        return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : null;
                      })()
                    : null;
                  return (
                    <li
                      key={lesson._id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-l-4 px-4 py-3.5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${accent} ${
                        lesson.status === 'cancelled' ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-navy-900">
                            {formatDateTimeIst(lesson.startAt)} – {formatTimeIst(lesson.endAt)}
                          </p>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[lesson.status]}`}
                          >
                            {lesson.countedOnCancel ? 'Late cancel' : lesson.status}
                          </span>
                          {lesson.reassignedFrom && (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                              Car swapped
                            </span>
                          )}
                          {avgSkill && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                              ★ {avgSkill}/5
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-600">
                          <strong className="text-navy-900">{lesson.learner?.name}</strong>
                          {' · '}
                          {lesson.instructor?.name}
                          {' · '}
                          <span className="capitalize">{lesson.vehicleType}</span> ({lesson.durationMinutes} min)
                          {lesson.vehicle?.name ? ` · ${lesson.vehicle.name}` : ''}
                        </p>
                        {(lesson.progressNote || lesson.notes) && (
                          <p className="truncate text-xs text-slate-500">
                            {lesson.progressNote || lesson.notes}
                          </p>
                        )}
                      </div>

                      <div className="no-print flex shrink-0 flex-wrap items-center gap-1.5">
                        {lesson.status === 'booked' && (
                          <>
                            <button
                              type="button"
                              onClick={() => copyReminder(lesson)}
                              title="Copy reminder"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-navy-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-700 transition hover:bg-navy-50"
                            >
                              <CopyIcon className="h-3.5 w-3.5" /> Remind
                            </button>
                            {(isStaff || isInstructor) && (
                              <button
                                type="button"
                                disabled={new Date(lesson.startAt).getTime() > Date.now()}
                                title={
                                  new Date(lesson.startAt).getTime() > Date.now()
                                    ? 'Can only mark complete after the scheduled IST start time'
                                    : 'Mark lesson completed'
                                }
                                onClick={() => openRatingModal(lesson, 'complete')}
                                className="cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-emerald-50"
                              >
                                {new Date(lesson.startAt).getTime() > Date.now() ? 'Upcoming' : 'Complete'}
                              </button>
                            )}
                            {canBook && (
                              <>
                                <button
                                  onClick={() => openMove(lesson)}
                                  className="btn-outline !px-2.5 !py-1.5 text-xs"
                                >
                                  Move
                                </button>
                                <button
                                  onClick={() => setCancelTarget(lesson)}
                                  className="cursor-pointer rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                          </>
                        )}
                        {lesson.status === 'completed' && (isStaff || isInstructor) && (
                          <button
                            type="button"
                            onClick={() => openRatingModal(lesson, 'edit')}
                            className="btn-outline !px-2.5 !py-1.5 text-xs"
                          >
                            {lesson.skills ? 'Edit note' : 'Rate'}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
      )}

      {ratingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitRating}
            className="animate-toast-in w-full max-w-md space-y-4 rounded-2xl border border-navy-200 bg-white p-6 shadow-2xl"
          >
            <div>
              <h3 className="text-lg font-bold text-navy-900">
                {ratingMode === 'complete' ? 'Complete & Rate Lesson' : 'Update Progress & Skills'}
              </h3>
              <p className="text-xs text-slate-500">
                {ratingTarget.learner?.name} · {formatDateTimeIst(ratingTarget.startAt)} — optional, adjust ratings or save right away.
              </p>
            </div>

            <div className="space-y-2.5">
              {SKILL_FIELDS.map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-700">{label}</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setSkills((prev) => ({ ...prev, [key]: n }))}
                        className={`h-7 w-7 cursor-pointer rounded-md text-xs font-bold transition ${
                          skills[key] >= n
                            ? 'bg-amber-500 text-navy-950'
                            : 'bg-navy-50 text-slate-400 hover:bg-navy-100'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <label className="block text-xs font-semibold text-slate-700">
              Progress note for learner & parent
              <textarea
                rows={3}
                className="input mt-1 !p-2.5 text-sm font-normal"
                placeholder="e.g. Good lane control! Focus on clutch biting point during hill starts next class."
                value={progressNote}
                onChange={(e) => setProgressNote(e.target.value)}
              />
            </label>

            <div className="flex justify-end gap-2 border-t border-navy-100 pt-3">
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                className="btn-outline !py-2 text-sm"
              >
                Cancel
              </button>
              <button disabled={ratingBusy} className="btn !py-2 text-sm">
                {ratingBusy
                  ? 'Saving...'
                  : ratingMode === 'complete'
                  ? 'Mark Complete & Save'
                  : 'Save Rating'}
              </button>
            </div>
          </form>
        </div>
      )}

      {moving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/55 p-4 backdrop-blur-xs">
          <div className="animate-toast-in w-full max-w-lg space-y-4 rounded-2xl border border-navy-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-navy-900">Move lesson</h3>
                <p className="text-xs text-slate-500">
                  Current: {formatDateTimeIst(moving.startAt)} · {moving.vehicle?.name}
                </p>
              </div>
              <button
                onClick={() => setMoving(null)}
                className="cursor-pointer rounded-lg px-2 py-1 text-slate-500 transition hover:bg-navy-50 hover:text-navy-900"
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

            <div className="flex justify-end gap-2 border-t border-navy-100 pt-3">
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

      <PaymentGatewayModal
        learner={payingOnline}
        onClose={() => setPayingOnline(null)}
        onPaid={async (payment) => {
          setPayingOnline(null);
          showToast(`Payment verified! GST Invoice ${payment.invoiceNo} generated.`);
          await loadAll();
          await openBill(payment._id);
        }}
      />

      <GstBillModal bill={activeBill} onClose={() => setActiveBill(null)} />

      <ConfirmModal
        open={!!cancelTarget}
        title="Cancel this lesson?"
        message={
          cancelTarget
            ? `${formatDateTimeIst(cancelTarget.startAt)} · ${cancelTarget.vehicle?.name} with ${cancelTarget.instructor?.name}`
            : ''
        }
        warning={
          cancelTargetUnder3h
            ? 'This lesson starts in UNDER 3 HOURS. Cancelling now WILL STILL COUNT as 1 used lesson in the package.'
            : null
        }
        confirmLabel={cancelTargetUnder3h ? 'Cancel (counts as used)' : 'Cancel lesson'}
        cancelLabel="Keep lesson"
        danger
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
