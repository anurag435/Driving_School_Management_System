import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import ConfirmModal from '../../components/ConfirmModal';
import { useToast } from '../../components/Toast';
import { ShieldIcon, WrenchIcon } from '../../components/Icons';

const EMPTY_VEHICLE = {
  name: '',
  type: 'car',
  registrationNo: '',
  transmission: 'manual',
};

const tomorrowIst = () => {
  const d = new Date(Date.now() + 5.5 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
};

const formatInr = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
const formatBlockRange = (b) => {
  const opts = { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
  const tOpts = { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' };
  return `${new Date(b.startAt).toLocaleString('en-IN', opts)} – ${new Date(b.endAt).toLocaleTimeString('en-IN', tOpts)}`;
};

export default function FleetAndLearners({ onChanged }) {
  const { showToast } = useToast();
  const [vehicles, setVehicles] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [learners, setLearners] = useState([]);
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
      const [vRes, mRes, uRes, bRes] = await Promise.all([
        api.get('/lessons/vehicles'),
        api.get('/lessons/meta'),
        api.get('/lessons/unlinked-users'),
        api.get('/lessons/blocks'),
      ]);
      setVehicles(vRes.data);
      setInstructors(mRes.data.instructors);
      setLearners(mRes.data.learners);
      setUnlinkedUsers(uRes.data);
      setBlocks(bRes.data);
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

  const toggleFee = async (l) => {
    try {
      await api.patch(`/lessons/learners/${l._id}/fee`, { feePaid: !l.feePaid });
      showToast(`Fee for ${l.name} marked ${l.feePaid ? 'pending' : 'paid'}.`);
      load();
    } catch (err) {
      fail(err);
    }
  };

  const updateRto = async (learnerId, patch, msg) => {
    try {
      await api.patch(`/lessons/learners/${learnerId}/rto`, patch);
      showToast(msg);
      load();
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
      showToast('Login account linked! That learner can now book lessons.');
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

  const activeVehicles = vehicles.filter((v) => v.active).length;
  const collectedRevenue = learners.filter((l) => l.feePaid).reduce((sum, l) => sum + (l.fee || 0), 0);
  const pendingRevenue = learners.filter((l) => !l.feePaid).reduce((sum, l) => sum + (l.fee || 0), 0);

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
          <p className="text-sm font-medium text-slate-500">Fees collected</p>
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
          not linked to an enrolled package yet:{' '}
          <span className="font-medium">{unlinkedUsers.map((u) => u.email).join(', ')}</span>.
        </div>
      )}

      {/* Fleet + Add Vehicle */}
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
          <h2 className="mb-3 text-lg font-bold text-navy-900">Fleet ({vehicles.length})</h2>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {vehicles.map((v) => (
              <li
                key={v._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-navy-100 bg-navy-50/25 p-3.5 transition hover:border-navy-300 hover:bg-white hover:shadow-sm"
              >
                <div>
                  <p className="text-sm font-semibold text-navy-900">{v.name}</p>
                  <p className="text-xs text-slate-500">
                    {v.registrationNo} · <span className="capitalize">{v.type}</span> ·{' '}
                    <span className="capitalize">{v.transmission}</span>
                  </p>
                </div>
                <button
                  onClick={() => toggle(v)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                    v.active
                      ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100'
                      : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {v.active ? 'Active' : 'Inactive'}
                </button>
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
          <p className="text-xs text-slate-500">
            Locks the same 15-min Slot index so nobody can book during servicing or leave.
          </p>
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
            Active maintenance & leave blocks ({blocks.length})
          </h2>
          {blocks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No active service or leave blocks. All vehicles and instructors follow normal hours.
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

      {/* Enrolled Learners + RTO Licence Readiness Tracker */}
      <div className="card">
        <div className="mb-4 flex items-center gap-2">
          <ShieldIcon className="h-5 w-5 text-navy-700" />
          <h2 className="text-lg font-bold text-navy-900">
            Enrolled learners & Pune RTO readiness ({learners.length})
          </h2>
        </div>
        {learners.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No enrolled learners yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2">
            {learners.map((l) => {
              const minRequired = l.course === 'two-wheeler' ? 8 : l.course === 'refresher' ? 1 : 15;
              const lessonsOk = l.lessonsUsed >= minRequired;
              const pct = Math.min(100, Math.round((l.lessonsUsed / (l.lessonsTotal || 1)) * 100));
              return (
                <div
                  key={l._id}
                  className="flex flex-col justify-between rounded-2xl border border-navy-200 bg-white p-4 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-navy-400 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-navy-900">{l.name}</p>
                        <p className="text-xs text-slate-500">
                          {l.phone} · {l.course} · {l.pickupAddress || 'Pune'}
                        </p>
                      </div>
                      <button
                        type="button"
                        title="Click to toggle fee payment status"
                        onClick={() => toggleFee(l)}
                        className={`cursor-pointer whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                          l.feePaid
                            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        {formatInr(l.fee)} · {l.feePaid ? 'Paid' : 'Pending'}
                      </button>
                    </div>

                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-xs font-medium text-slate-600">
                        <span>Used: {l.lessonsUsed}</span>
                        <span>Total: {l.lessonsTotal}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-navy-100">
                        <div
                          className="h-full rounded-full bg-navy-700 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* RTO Milestones */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateRto(
                            l._id,
                            { hasLearnerLicence: !l.hasLearnerLicence },
                            `Learner licence status updated for ${l.name}.`
                          )
                        }
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                          l.hasLearnerLicence
                            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                            : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {l.hasLearnerLicence ? '✓ LL Ready' : '○ LL Pending'}
                      </button>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          lessonsOk
                            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                            : 'bg-navy-50 text-navy-700 ring-1 ring-navy-200'
                        }`}
                      >
                        {lessonsOk ? `✓ ${minRequired}+ Lessons` : `${l.lessonsUsed}/${minRequired} for Test`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateRto(
                            l._id,
                            { mockTestPassed: !l.mockTestPassed },
                            `Mock test status updated for ${l.name}.`
                          )
                        }
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                          l.mockTestPassed
                            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                            : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {l.mockTestPassed ? '✓ Mock Passed' : '○ Mock Test'}
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 border-t border-navy-100 pt-3">
                    {l.user ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                          Linked: {l.user.email}
                        </span>
                        <button
                          onClick={() => setUnlinkTarget(l)}
                          className="cursor-pointer text-[11px] font-semibold text-slate-500 transition hover:text-red-600"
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
        )}
      </div>

      <ConfirmModal
        open={!!unlinkTarget}
        title="Unlink login account?"
        message={`Remove ${unlinkTarget?.user?.email} from ${unlinkTarget?.name}'s enrolled package? They won't be able to book lessons until re-linked.`}
        confirmLabel="Unlink"
        cancelLabel="Cancel"
        danger
        onConfirm={executeUnlink}
        onCancel={() => setUnlinkTarget(null)}
      />

      <ConfirmModal
        open={!!deleteBlockTarget}
        title="Remove maintenance/leave block?"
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
