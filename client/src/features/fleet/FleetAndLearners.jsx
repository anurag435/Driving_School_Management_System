import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import ConfirmModal from '../../components/ConfirmModal';
import SignaturePad from '../../components/SignaturePad';
import GstBillModal from '../payments/GstBillModal';
import { useToast } from '../../components/Toast';
import { AlertIcon, CopyIcon, ShieldIcon, WrenchIcon } from '../../components/Icons';

const EMPTY_VEHICLE = {
  name: '',
  type: 'car',
  registrationNo: '',
  transmission: 'manual',
};

const DOC_LABELS = [
  ['aadhaarSubmitted', 'Aadhaar'],
  ['ageProofSubmitted', 'Age Proof'],
  ['llCopySubmitted', 'LL Copy'],
  ['photosSubmitted', 'Photos'],
  ['form1aSubmitted', 'Form 1A'],
];

const tomorrowIst = () => {
  const d = new Date(Date.now() + 5.5 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
};

const formatInr = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
const formatDateShort = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';
const toDateInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');

const formatBlockRange = (b) => {
  const opts = { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
  const tOpts = { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' };
  return `${new Date(b.startAt).toLocaleString('en-IN', opts)} – ${new Date(b.endAt).toLocaleTimeString('en-IN', tOpts)}`;
};

function LicenceBadge({ info }) {
  if (!info || info.state === 'not_issued') {
    return (
      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
        LL date not set
      </span>
    );
  }
  if (info.state === 'waiting') {
    return (
      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
        30-day wait · {info.daysUntilEligible}d left
      </span>
    );
  }
  if (info.state === 'expiring_soon') {
    return (
      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-300">
        LL expires in {info.daysUntilExpiry}d
      </span>
    );
  }
  if (info.state === 'expired') {
    return (
      <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700 ring-1 ring-red-200">
        LL Expired
      </span>
    );
  }
  return (
    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
      DL Eligible · exp {formatDateShort(info.llExpiresAt)}
    </span>
  );
}

export default function FleetAndLearners({ onChanged }) {
  const { showToast } = useToast();
  const [vehicles, setVehicles] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [learners, setLearners] = useState([]);
  const [payments, setPayments] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [unlinkedUsers, setUnlinkedUsers] = useState([]);
  const [selectedUserByLearner, setSelectedUserByLearner] = useState({});
  const [form, setForm] = useState(EMPTY_VEHICLE);
  const [blockForm, setBlockForm] = useState({
    targetType: 'vehicle',
    vehicleId: '',
    instructorId: '',
    date: tomorrowIst(),
    startTime: '12:00',
    endTime: '14:00',
    reason: '',
  });
  const [unlinkTarget, setUnlinkTarget] = useState(null);
  const [deleteBlockTarget, setDeleteBlockTarget] = useState(null);

  // Breakdown modal state
  const [breakdownVehicle, setBreakdownVehicle] = useState(null);
  const [breakdownForm, setBreakdownForm] = useState({
    date: tomorrowIst(),
    startTime: '06:00',
    endTime: '20:00',
    reason: 'Engine / tyre issue',
  });
  const [breakdownBusy, setBreakdownBusy] = useState(false);

  // Payment modal state
  const [payLearner, setPayLearner] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'upi', reference: '', note: '' });
  const [payBusy, setPayBusy] = useState(false);
  const [activeBill, setActiveBill] = useState(null);

  // Expanded RTO / Docs / Mock / Signature drawer per learner
  const [expandedLearner, setExpandedLearner] = useState(null);

  const fail = useCallback(
    (err) =>
      showToast(
        err.response?.data?.message ||
          (err.response ? `Request failed (${err.response.status})` : 'Cannot reach the server'),
        'error'
      ),
    [showToast]
  );

  const load = useCallback(async () => {
    try {
      const [vRes, mRes, uRes, bRes, pRes] = await Promise.all([
        api.get('/lessons/vehicles'),
        api.get('/lessons/meta'),
        api.get('/lessons/unlinked-users'),
        api.get('/lessons/blocks'),
        api.get('/payments'),
      ]);
      setVehicles(vRes.data);
      setInstructors(mRes.data.instructors);
      setLearners(mRes.data.learners);
      setUnlinkedUsers(uRes.data);
      setBlocks(bRes.data);
      setPayments(pRes.data);
      setBlockForm((prev) => ({
        ...prev,
        vehicleId: prev.vehicleId || vRes.data[0]?._id || '',
        instructorId: prev.instructorId || mRes.data.instructors[0]?._id || '',
      }));
    } catch (err) {
      fail(err);
    }
  }, [fail]);

  useEffect(() => {
    load();
  }, [load]);

  const addVehicle = async (e) => {
    e.preventDefault();
    try {
      await api.post('/lessons/vehicles', form);
      setForm(EMPTY_VEHICLE);
      showToast('Vehicle added to fleet.');
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const toggle = async (v) => {
    try {
      await api.patch(`/lessons/vehicles/${v._id}`, { active: !v.active });
      showToast(`${v.name} marked ${v.active ? 'inactive' : 'active'}.`);
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const submitBreakdown = async (e) => {
    e.preventDefault();
    if (!breakdownVehicle) return;
    setBreakdownBusy(true);
    try {
      const res = await api.post(`/lessons/vehicles/${breakdownVehicle._id}/breakdown`, breakdownForm);
      showToast(
        res.data.message,
        res.data.unassignedCount > 0 ? 'warning' : 'success'
      );
      setBreakdownVehicle(null);
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    } finally {
      setBreakdownBusy(false);
    }
  };

  const addBlock = async (e) => {
    e.preventDefault();
    try {
      await api.post('/lessons/blocks', blockForm);
      setBlockForm((prev) => ({ ...prev, reason: '' }));
      showToast('Time blocked using 15-min slot locks.');
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const executeDeleteBlock = async () => {
    if (!deleteBlockTarget) return;
    try {
      await api.delete(`/lessons/blocks/${deleteBlockTarget._id}`);
      showToast('Block removed and slots freed.');
      setDeleteBlockTarget(null);
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const openPayModal = (l) => {
    const due = Math.max(0, (l.fee || 0) - (l.amountPaid || 0));
    setPayLearner(l);
    setPayForm({ amount: String(due), method: 'upi', reference: '', note: '' });
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    if (!payLearner) return;
    setPayBusy(true);
    try {
      const res = await api.post('/payments', {
        learnerId: payLearner._id,
        amount: Number(payForm.amount),
        method: payForm.method,
        reference: payForm.reference,
        note: payForm.note,
      });
      showToast(`GST Invoice ${res.data.invoiceNo} generated!`);
      setPayLearner(null);
      await load();
      onChanged?.();
      const billRes = await api.get(`/payments/${res.data._id}/bill`);
      setActiveBill(billRes.data);
    } catch (err) {
      fail(err);
    } finally {
      setPayBusy(false);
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

  const updateRto = async (learnerId, patch, msg) => {
    try {
      await api.patch(`/lessons/learners/${learnerId}/rto`, patch);
      showToast(msg);
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const linkAccount = async (learnerId) => {
    const userId = selectedUserByLearner[learnerId];
    if (!userId) return;
    try {
      await api.patch(`/lessons/learners/${learnerId}/link-user`, { userId });
      setSelectedUserByLearner((prev) => ({ ...prev, [learnerId]: '' }));
      showToast('Login account linked!');
      load();
    } catch (err) {
      fail(err);
    }
  };

  const executeUnlink = async () => {
    if (!unlinkTarget) return;
    try {
      await api.patch(`/lessons/learners/${unlinkTarget._id}/link-user`, { userId: null });
      showToast('Login account unlinked.');
      setUnlinkTarget(null);
      load();
    } catch (err) {
      fail(err);
    }
  };

  const copyParentLink = async (learner) => {
    if (!learner.parentShareToken) return;
    const url = `${window.location.origin}/progress/${learner.parentShareToken}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Parent Progress Report link copied!');
    } catch {
      showToast(url, 'warning');
    }
  };

  const activeVehicles = vehicles.filter((v) => v.active).length;
  const collectedRevenue = learners.reduce((sum, l) => sum + (l.amountPaid || 0), 0);
  const pendingRevenue = learners.reduce((sum, l) => sum + (l.balanceDue || 0), 0);

  return (
    <div className="space-y-6">
      {/* Revenue & Fleet Summary */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="card border-t-4 border-t-navy-700 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Enrolled learners</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">{learners.length}</p>
        </div>
        <div className="card border-t-4 border-t-navy-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Active fleet</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">
            {activeVehicles}
            <span className="ml-1 text-base font-medium text-slate-400">/ {vehicles.length}</span>
          </p>
        </div>
        <div className="card border-t-4 border-t-emerald-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Fees collected (GST)</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-700">
            {formatInr(collectedRevenue)}
          </p>
        </div>
        <div className="card border-t-4 border-t-amber-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Fees pending</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-700">
            {formatInr(pendingRevenue)}
          </p>
        </div>
      </div>

      {unlinkedUsers.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>{unlinkedUsers.length} registered learner login{unlinkedUsers.length > 1 ? 's' : ''}</strong>{' '}
          not linked yet:{' '}
          <span className="font-medium">{unlinkedUsers.map((u) => u.email).join(', ')}</span>.
        </div>
      )}

      {/* Fleet + Breakdown Button */}
      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <form onSubmit={addVehicle} className="card space-y-3">
          <h2 className="text-lg font-bold text-navy-900">Add fleet vehicle</h2>
          <input
            required
            className="input"
            placeholder="Model name (e.g. Honda Amaze #4)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            required
            className="input uppercase"
            placeholder="Registration (e.g. MH-12-FG-1004)"
            value={form.registrationNo}
            onChange={(e) => setForm({ ...form, registrationNo: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              className="input"
              value={form.type}
              onChange={(e) =>
                setForm({
                  ...form,
                  type: e.target.value,
                  transmission: e.target.value === 'scooter' ? 'automatic' : 'manual',
                })
              }
            >
              <option value="car">Car (45 min)</option>
              <option value="scooter">Scooter (30 min)</option>
            </select>
            <select
              className="input"
              value={form.transmission}
              onChange={(e) => setForm({ ...form, transmission: e.target.value })}
            >
              <option value="manual">Manual</option>
              <option value="automatic">Automatic</option>
            </select>
          </div>
          <button className="btn w-full">Add vehicle</button>
        </form>

        <div className="card">
          <h2 className="mb-1 text-lg font-bold text-navy-900">Fleet ({vehicles.length})</h2>
          <p className="mb-3 text-xs text-slate-500">
            Click <strong>Breakdown</strong> to auto-move booked lessons onto a spare car/scooter and lock the broken vehicle.
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {vehicles.map((v) => (
              <li
                key={v._id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-navy-100 bg-navy-50/25 p-3.5 transition hover:border-navy-300 hover:bg-white hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-navy-900">{v.name}</p>
                    <p className="text-xs text-slate-500">
                      {v.registrationNo} · <span className="capitalize">{v.type}</span> ·{' '}
                      <span className="capitalize">{v.transmission}</span>
                    </p>
                  </div>
                  <button
                    onClick={() => toggle(v)}
                    className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      v.active
                        ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {v.active ? 'Active' : 'Inactive'}
                  </button>
                </div>
                {v.active && (
                  <button
                    type="button"
                    onClick={() => setBreakdownVehicle(v)}
                    className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                  >
                    <AlertIcon className="h-3.5 w-3.5" /> Breakdown / Auto-Reassign
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Maintenance / Instructor Leave Blocks */}
      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <form onSubmit={addBlock} className="card space-y-3">
          <div className="flex items-center gap-2">
            <WrenchIcon className="h-4 w-4 text-navy-700" />
            <h2 className="text-lg font-bold text-navy-900">Block time (Leave / Service)</h2>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {['vehicle', 'instructor'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setBlockForm({ ...blockForm, targetType: t })}
                className={`cursor-pointer rounded-lg border py-2 text-xs font-semibold capitalize transition ${
                  blockForm.targetType === t
                    ? 'border-navy-700 bg-navy-700 text-white'
                    : 'border-navy-200 bg-white text-navy-800 hover:bg-navy-50'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          {blockForm.targetType === 'vehicle' ? (
            <select
              required
              className="input text-sm"
              value={blockForm.vehicleId}
              onChange={(e) => setBlockForm({ ...blockForm, vehicleId: e.target.value })}
            >
              {vehicles.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.name} ({v.registrationNo})
                </option>
              ))}
            </select>
          ) : (
            <select
              required
              className="input text-sm"
              value={blockForm.instructorId}
              onChange={(e) => setBlockForm({ ...blockForm, instructorId: e.target.value })}
            >
              {instructors.map((i) => (
                <option key={i._id} value={i._id}>
                  {i.name}
                </option>
              ))}
            </select>
          )}
          <input
            required
            type="date"
            className="input text-sm"
            value={blockForm.date}
            onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-medium text-slate-600">
              From (15-min)
              <input
                required
                type="time"
                step="900"
                className="input mt-1 !p-2 text-xs"
                value={blockForm.startTime}
                onChange={(e) => setBlockForm({ ...blockForm, startTime: e.target.value })}
              />
            </label>
            <label className="text-xs font-medium text-slate-600">
              To (15-min)
              <input
                required
                type="time"
                step="900"
                className="input mt-1 !p-2 text-xs"
                value={blockForm.endTime}
                onChange={(e) => setBlockForm({ ...blockForm, endTime: e.target.value })}
              />
            </label>
          </div>
          <input
            required
            className="input text-sm"
            placeholder="Reason (e.g. Brake service / Half-day leave)"
            value={blockForm.reason}
            onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
          />
          <button className="btn w-full">Lock slot range</button>
        </form>

        <div className="card">
          <h2 className="mb-3 text-lg font-bold text-navy-900">
            Active blocks & breakdowns ({blocks.length})
          </h2>
          {blocks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No active service, breakdown, or leave blocks.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {blocks.map((b) => (
                <li
                  key={b._id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50/40 p-3.5"
                >
                  <div>
                    <p className="text-sm font-bold text-navy-900">
                      {b.targetType === 'vehicle'
                        ? `${b.vehicle?.name} (${b.vehicle?.registrationNo})`
                        : b.instructor?.name}
                    </p>
                    <p className="text-xs text-slate-600">
                      {formatBlockRange(b)} · <strong>{b.reason}</strong>
                    </p>
                  </div>
                  <button
                    onClick={() => setDeleteBlockTarget(b)}
                    className="cursor-pointer rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Enrolled Learners: Part Payments / GST Bills / Licence Dates / Mock / Docs / Signature */}
      <div className="card">
        <div className="mb-4 flex items-center gap-2">
          <ShieldIcon className="h-5 w-5 text-navy-700" />
          <h2 className="text-lg font-bold text-navy-900">
            Enrolled learners, Billing, RTO & Documents ({learners.length})
          </h2>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {learners.map((l) => {
            const minRequired = l.course === 'two-wheeler' ? 8 : l.course === 'refresher' ? 1 : 15;
            const lessonsOk = l.lessonsUsed >= minRequired;
            const learnerPayments = payments.filter(
              (p) => String(p.learner?._id || p.learner) === String(l._id)
            );
            const docsDone = DOC_LABELS.filter(([k]) => l.documents?.[k]).length;
            const isOpen = expandedLearner === l._id;

            return (
              <div
                key={l._id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-navy-200 bg-white p-4 shadow-xs transition duration-200 hover:border-navy-400 hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-navy-900">
                        {l.name}
                        {l.prefersFemaleInstructor && (
                          <span className="ml-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                            Woman inst.
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        {l.phone} · {l.course} · {l.pickupAddress || 'Pune'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          l.balanceDue <= 0
                            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                            : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                        }`}
                      >
                        {l.balanceDue <= 0
                          ? `Paid ${formatInr(l.amountPaid)}`
                          : `Due ${formatInr(l.balanceDue)} / ${formatInr(l.fee)}`}
                      </span>
                      {l.balanceDue > 0 && (
                        <button
                          type="button"
                          onClick={() => openPayModal(l)}
                          className="btn !px-2.5 !py-1 text-[11px]"
                        >
                          + Pay
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Licence Dates + RTO Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    <LicenceBadge info={l.licenceInfo} />
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        lessonsOk
                          ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                          : 'bg-navy-50 text-navy-700 ring-1 ring-navy-200'
                      }`}
                    >
                      {l.lessonsUsed}/{minRequired} lessons
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        l.mockTestPassed
                          ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                          : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                      }`}
                    >
                      {l.mockTestPassed
                        ? `Mock Passed (${l.mockTestScore ?? '—'}%)`
                        : l.mockTestScore !== undefined
                        ? `Mock: ${l.mockTestScore}%`
                        : 'Mock Pending'}
                    </span>
                    <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-[11px] font-semibold text-navy-700 ring-1 ring-navy-200">
                      Docs {docsDone}/5
                    </span>
                    {l.signature && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                        Signed ✓
                      </span>
                    )}
                  </div>

                  {/* Actions Row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedLearner(isOpen ? null : l._id)}
                      className="btn-outline !px-2.5 !py-1 text-xs"
                    >
                      {isOpen ? 'Hide details' : 'Edit RTO, Docs & Sign'}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyParentLink(l)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-xs font-semibold text-navy-700 transition hover:bg-navy-50"
                    >
                      <CopyIcon className="h-3.5 w-3.5" /> Parent Link
                    </button>
                    {learnerPayments.map((p) => (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => openBill(p._id)}
                        className="cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        {p.invoiceNo} ({formatInr(p.totalAmount)})
                      </button>
                    ))}
                  </div>

                  {/* Expandable RTO / Docs / Mock / Signature Drawer */}
                  {isOpen && (
                    <div className="space-y-4 rounded-xl border border-navy-100 bg-navy-50/40 p-3.5 text-xs">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block font-semibold text-slate-700">
                          LL Issued Date (30d wait / 6m expiry)
                          <input
                            type="date"
                            className="input mt-1 !p-2 text-xs font-normal"
                            value={toDateInput(l.llIssuedDate)}
                            onChange={(e) =>
                              updateRto(
                                l._id,
                                { llIssuedDate: e.target.value || null },
                                'LL issue date updated!'
                              )
                            }
                          />
                        </label>
                        <label className="block font-semibold text-slate-700">
                          Mock Test Score (0–100)
                          <input
                            type="number"
                            min="0"
                            max="100"
                            className="input mt-1 !p-2 text-xs font-normal"
                            defaultValue={l.mockTestScore ?? ''}
                            onBlur={(e) => {
                              const v = e.target.value;
                              if (v !== String(l.mockTestScore ?? '')) {
                                updateRto(
                                  l._id,
                                  { mockTestScore: v === '' ? null : Number(v), mockTestDate: new Date().toISOString() },
                                  'Mock test score saved.'
                                );
                              }
                            }}
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateRto(
                              l._id,
                              { mockTestPassed: !l.mockTestPassed },
                              `Mock test marked ${!l.mockTestPassed ? 'PASSED' : 'pending'}.`
                            )
                          }
                          className={`cursor-pointer rounded-full px-3 py-1 font-semibold ${
                            l.mockTestPassed
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white text-slate-700 ring-1 ring-navy-200 hover:bg-navy-50'
                          }`}
                        >
                          {l.mockTestPassed ? '✓ Mock Passed' : 'Mark Mock Passed'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateRto(
                              l._id,
                              { prefersFemaleInstructor: !l.prefersFemaleInstructor },
                              'Instructor preference updated.'
                            )
                          }
                          className={`cursor-pointer rounded-full px-3 py-1 font-semibold ${
                            l.prefersFemaleInstructor
                              ? 'bg-amber-500 text-white'
                              : 'bg-white text-slate-700 ring-1 ring-navy-200 hover:bg-navy-50'
                          }`}
                        >
                          {l.prefersFemaleInstructor ? '✓ Woman Instructor' : 'Woman Instructor Pref'}
                        </button>
                      </div>

                      <div>
                        <p className="mb-1.5 font-semibold text-slate-700">Document Checklist</p>
                        <div className="flex flex-wrap gap-2">
                          {DOC_LABELS.map(([key, label]) => (
                            <label
                              key={key}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-navy-200 bg-white px-2.5 py-1"
                            >
                              <input
                                type="checkbox"
                                className="accent-navy-700"
                                checked={!!l.documents?.[key]}
                                onChange={(e) =>
                                  updateRto(
                                    l._id,
                                    { documents: { [key]: e.target.checked } },
                                    `${label} status saved.`
                                  )
                                }
                              />
                              {label}
                            </label>
                          ))}
                        </div>
                      </div>

                      <SignaturePad
                        initialValue={l.signature}
                        label={`Learner Signature (${l.name})`}
                        onSave={(sig) => updateRto(l._id, { signature: sig }, 'Signature saved!')}
                      />
                    </div>
                  )}
                </div>

                {/* Account Link Bar */}
                <div className="border-t border-navy-100 pt-2.5">
                  {l.user ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                        Linked: {l.user.email}
                      </span>
                      <button
                        onClick={() => setUnlinkTarget(l)}
                        className="cursor-pointer text-[11px] font-semibold text-slate-500 hover:text-red-600"
                      >
                        Unlink
                      </button>
                    </div>
                  ) : unlinkedUsers.length > 0 ? (
                    <div className="flex gap-1.5">
                      <select
                        className="input !p-1.5 text-xs"
                        value={selectedUserByLearner[l._id] || ''}
                        onChange={(e) =>
                          setSelectedUserByLearner((prev) => ({
                            ...prev,
                            [l._id]: e.target.value,
                          }))
                        }
                      >
                        <option value="">Link login email...</option>
                        {unlinkedUsers.map((u) => (
                          <option key={u._id} value={u._id}>
                            {u.email}
                          </option>
                        ))}
                      </select>
                      <button
                        disabled={!selectedUserByLearner[l._id]}
                        onClick={() => linkAccount(l._id)}
                        className="btn !px-3 !py-1.5 text-xs"
                      >
                        Link
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400">No login linked</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Breakdown Modal */}
      {breakdownVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitBreakdown}
            className="animate-toast-in w-full max-w-md space-y-4 rounded-2xl border border-amber-300 bg-white p-6 shadow-2xl"
          >
            <div>
              <h3 className="text-lg font-bold text-navy-900">Report Breakdown</h3>
              <p className="text-xs text-slate-500">
                {breakdownVehicle.name} ({breakdownVehicle.registrationNo}) — automatically moves booked lessons to another available {breakdownVehicle.type}.
              </p>
            </div>
            <label className="block text-xs font-semibold text-slate-700">
              Date
              <input
                required
                type="date"
                className="input mt-1 !p-2 text-sm font-normal"
                value={breakdownForm.date}
                onChange={(e) => setBreakdownForm({ ...breakdownForm, date: e.target.value })}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-700">
                From
                <input
                  required
                  type="time"
                  step="900"
                  className="input mt-1 !p-2 text-sm font-normal"
                  value={breakdownForm.startTime}
                  onChange={(e) => setBreakdownForm({ ...breakdownForm, startTime: e.target.value })}
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                To
                <input
                  required
                  type="time"
                  step="900"
                  className="input mt-1 !p-2 text-sm font-normal"
                  value={breakdownForm.endTime}
                  onChange={(e) => setBreakdownForm({ ...breakdownForm, endTime: e.target.value })}
                />
              </label>
            </div>
            <input
              required
              className="input text-sm"
              placeholder="Reason (e.g. Clutch cable snapped)"
              value={breakdownForm.reason}
              onChange={(e) => setBreakdownForm({ ...breakdownForm, reason: e.target.value })}
            />
            <div className="flex justify-end gap-2 border-t border-navy-100 pt-3">
              <button type="button" onClick={() => setBreakdownVehicle(null)} className="btn-outline !py-2 text-sm">
                Cancel
              </button>
              <button disabled={breakdownBusy} className="btn !py-2 text-sm">
                {breakdownBusy ? 'Reassigning...' : 'Block & Auto-Move Lessons'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Part Payment Modal */}
      {payLearner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitPayment}
            className="animate-toast-in w-full max-w-md space-y-4 rounded-2xl border border-navy-200 bg-white p-6 shadow-2xl"
          >
            <div>
              <h3 className="text-lg font-bold text-navy-900">Record Payment & Generate GST Bill</h3>
              <p className="text-xs text-slate-500">
                {payLearner.name} · Remaining due: <strong>{formatInr(payLearner.balanceDue)}</strong> (part payments supported)
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-700">
                Amount (₹ incl. 18% GST)
                <input
                  required
                  type="number"
                  min="1"
                  max={payLearner.balanceDue}
                  step="1"
                  className="input mt-1 !p-2 text-sm font-normal"
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Method
                <select
                  className="input mt-1 !p-2 text-sm font-normal"
                  value={payForm.method}
                  onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank">Bank Transfer</option>
                </select>
              </label>
            </div>
            <input
              className="input text-sm"
              placeholder="UPI / Receipt ref (optional)"
              value={payForm.reference}
              onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
            />
            <input
              className="input text-sm"
              placeholder="Note (e.g. Instalment #1)"
              value={payForm.note}
              onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
            />
            <div className="flex justify-end gap-2 border-t border-navy-100 pt-3">
              <button type="button" onClick={() => setPayLearner(null)} className="btn-outline !py-2 text-sm">
                Cancel
              </button>
              <button disabled={payBusy} className="btn !py-2 text-sm">
                {payBusy ? 'Generating...' : 'Save & View GST Bill'}
              </button>
            </div>
          </form>
        </div>
      )}

      <GstBillModal bill={activeBill} onClose={() => setActiveBill(null)} />

      <ConfirmModal
        open={!!unlinkTarget}
        title="Unlink login account?"
        message={`Remove ${unlinkTarget?.user?.email} from ${unlinkTarget?.name}'s enrolled package?`}
        confirmLabel="Unlink"
        cancelLabel="Cancel"
        danger
        onConfirm={executeUnlink}
        onCancel={() => setUnlinkTarget(null)}
      />

      <ConfirmModal
        open={!!deleteBlockTarget}
        title="Remove block?"
        message={`Free up "${deleteBlockTarget?.reason}" so those 15-minute slots become bookable again.`}
        confirmLabel="Remove block"
        cancelLabel="Keep block"
        danger
        onConfirm={executeDeleteBlock}
        onCancel={() => setDeleteBlockTarget(null)}
      />
    </div>
  );
}
