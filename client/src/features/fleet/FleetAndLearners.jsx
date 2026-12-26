import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import ConfirmModal from '../../components/ConfirmModal';
import { useToast } from '../../components/Toast';
import { DashboardSkeleton } from '../../components/Skeleton';
import { AlertIcon, CarIcon, WrenchIcon } from '../../components/Icons';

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

const formatBlockRange = (b) => {
  const opts = { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
  const tOpts = { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' };
  return `${new Date(b.startAt).toLocaleString('en-IN', opts)} – ${new Date(b.endAt).toLocaleTimeString('en-IN', tOpts)}`;
};

export default function FleetAndLearners({ onChanged }) {
  const { showToast } = useToast();
  const [vehicles, setVehicles] = useState(null);
  const [instructors, setInstructors] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [showAddBlock, setShowAddBlock] = useState(false);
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
  const [deleteBlockTarget, setDeleteBlockTarget] = useState(null);
  const [breakdownVehicle, setBreakdownVehicle] = useState(null);
  const [breakdownForm, setBreakdownForm] = useState({
    date: tomorrowIst(),
    startTime: '06:00',
    endTime: '20:00',
    reason: 'Engine / tyre issue',
  });
  const [breakdownBusy, setBreakdownBusy] = useState(false);
  const [fineVehicleId, setFineVehicleId] = useState('');
  const [fineAt, setFineAt] = useState('');
  const [fineResult, setFineResult] = useState(null);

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
      const [vRes, mRes, bRes] = await Promise.all([
        api.get('/lessons/vehicles'),
        api.get('/lessons/meta'),
        api.get('/lessons/blocks'),
      ]);
      setVehicles(vRes.data);
      setInstructors(mRes.data.instructors);
      setBlocks(bRes.data);
      setBlockForm((prev) => ({
        ...prev,
        vehicleId: prev.vehicleId || vRes.data[0]?._id || '',
        instructorId: prev.instructorId || mRes.data.instructors[0]?._id || '',
      }));
      setFineVehicleId((prev) => prev || vRes.data[0]?._id || '');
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
      setShowAddVehicle(false);
      showToast('Vehicle added.');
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
      showToast(res.data.message, res.data.unassignedCount > 0 ? 'warning' : 'success');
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
      setShowAddBlock(false);
      showToast('Time blocked.');
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const traceFine = async (e) => {
    e.preventDefault();
    if (!fineVehicleId || !fineAt) return;
    try {
      const iso = new Date(fineAt).toISOString();
      const res = await api.get(`/lessons/vehicles/${fineVehicleId}/driver-at`, { params: { at: iso } });
      setFineResult(res.data);
    } catch (err) {
      fail(err);
    }
  };

  const executeDeleteBlock = async () => {
    if (!deleteBlockTarget) return;
    try {
      await api.delete(`/lessons/blocks/${deleteBlockTarget._id}`);
      showToast('Block removed.');
      setDeleteBlockTarget(null);
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  if (vehicles === null) {
    return <DashboardSkeleton cards={3} />;
  }

  const activeVehicles = vehicles.filter((v) => v.active).length;
  const carsCount = vehicles.filter((v) => v.type === 'car').length;
  const scootersCount = vehicles.filter((v) => v.type === 'scooter').length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card border-t-4 border-t-navy-700 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Active fleet</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">
            {activeVehicles}
            <span className="ml-1 text-base font-medium text-slate-400">/ {vehicles.length}</span>
          </p>
        </div>
        <div className="card border-t-4 border-t-navy-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Cars · Scooters</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">
            {carsCount} <span className="text-lg font-medium text-slate-400">·</span> {scootersCount}
          </p>
        </div>
        <div className="card border-t-4 border-t-[#c27d38] hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Active blocks</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-700">{blocks.length}</p>
        </div>
      </div>

      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CarIcon className="h-5 w-5 text-navy-700" />
            <div>
              <h2 className="text-lg font-bold text-navy-900">Vehicles ({vehicles.length})</h2>
              <p className="text-xs text-slate-500">
                Use <strong>Breakdown</strong> to automatically move lessons onto a spare car or scooter.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddVehicle((s) => !s)}
            className="btn !px-3.5 !py-1.5 text-xs"
          >
            {showAddVehicle ? 'Hide form' : '+ Add vehicle'}
          </button>
        </div>

        {showAddVehicle && (
          <form onSubmit={addVehicle} className="animate-toast-in grid gap-3 rounded-xl border border-navy-100 bg-navy-50/40 p-4 sm:grid-cols-2 lg:grid-cols-5">
            <input
              required
              className="input !p-2.5 text-sm"
              placeholder="Model (e.g. Honda Amaze #4)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <input
              required
              className="input !p-2.5 text-sm uppercase"
              placeholder="MH-12-FG-1004"
              value={form.registrationNo}
              onChange={(e) => setForm({ ...form, registrationNo: e.target.value })}
            />
            <select
              className="input !p-2.5 text-sm"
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
              className="input !p-2.5 text-sm"
              value={form.transmission}
              onChange={(e) => setForm({ ...form, transmission: e.target.value })}
            >
              <option value="manual">Manual</option>
              <option value="automatic">Automatic</option>
            </select>
            <button className="btn !py-2.5 text-sm">Save vehicle</button>
          </form>
        )}

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v) => (
            <li
              key={v._id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-navy-200 bg-white p-4 transition hover:border-navy-400 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-navy-900">{v.name}</p>
                  <p className="text-xs text-slate-500">
                    {v.registrationNo} · <span className="capitalize">{v.type}</span> ·{' '}
                    <span className="capitalize">{v.transmission}</span>
                    {v.breakdownCount > 0 && ` · ${v.breakdownCount} breakdown${v.breakdownCount > 1 ? 's' : ''}`}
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
                  <AlertIcon className="h-3.5 w-3.5" /> Report breakdown
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="card space-y-3">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Trace Traffic Fine</h2>
          <p className="text-xs text-slate-500">
            Find out which instructor and learner were driving a car or scooter at the time of a fine.
          </p>
        </div>
        <form onSubmit={traceFine} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <select
            className="input !p-2.5 text-sm"
            value={fineVehicleId}
            onChange={(e) => setFineVehicleId(e.target.value)}
          >
            {vehicles.map((v) => (
              <option key={v._id} value={v._id}>
                {v.name} ({v.registrationNo})
              </option>
            ))}
          </select>
          <input
            required
            type="datetime-local"
            className="input !p-2.5 text-sm"
            value={fineAt}
            onChange={(e) => setFineAt(e.target.value)}
          />
          <button className="btn !px-4 !py-2.5 text-sm">Check Driver</button>
        </form>
        {fineResult && (
          <div
            className={`rounded-xl border p-3.5 text-xs ${
              fineResult.found
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-navy-100 bg-navy-50/40 text-slate-600'
            }`}
          >
            {fineResult.found ? (
              <p>
                Driven by <strong>{fineResult.lesson.instructor?.name}</strong> with learner{' '}
                <strong>{fineResult.lesson.learner?.name}</strong> ({fineResult.lesson.learner?.phone}).
              </p>
            ) : (
              <p>No active or completed lesson found for that vehicle at the selected time.</p>
            )}
          </div>
        )}
      </div>

      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <WrenchIcon className="h-5 w-5 text-navy-700" />
            <div>
              <h2 className="text-lg font-bold text-navy-900">
                Service & Leave Blocks ({blocks.length})
              </h2>
              <p className="text-xs text-slate-500">
                Prevent bookings when a car is in service or an instructor is on leave.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddBlock((s) => !s)}
            className="btn-outline !px-3.5 !py-1.5 text-xs"
          >
            {showAddBlock ? 'Hide form' : '+ Block time'}
          </button>
        </div>

        {showAddBlock && (
          <form onSubmit={addBlock} className="animate-toast-in space-y-3 rounded-xl border border-navy-100 bg-navy-50/40 p-4">
            <div className="flex gap-2">
              {['vehicle', 'instructor'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setBlockForm({ ...blockForm, targetType: t })}
                  className={`cursor-pointer rounded-lg border px-4 py-1.5 text-xs font-semibold capitalize transition ${
                    blockForm.targetType === t
                      ? 'border-navy-700 bg-navy-700 text-white'
                      : 'border-navy-200 bg-white text-navy-800 hover:bg-navy-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {blockForm.targetType === 'vehicle' ? (
                <select
                  required
                  className="input !p-2 text-xs"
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
                  className="input !p-2 text-xs"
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
                className="input !p-2 text-xs"
                value={blockForm.date}
                onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })}
              />
              <input
                required
                type="time"
                step="900"
                className="input !p-2 text-xs"
                value={blockForm.startTime}
                onChange={(e) => setBlockForm({ ...blockForm, startTime: e.target.value })}
              />
              <input
                required
                type="time"
                step="900"
                className="input !p-2 text-xs"
                value={blockForm.endTime}
                onChange={(e) => setBlockForm({ ...blockForm, endTime: e.target.value })}
              />
              <input
                required
                className="input !p-2 text-xs"
                placeholder="Reason (e.g. Service)"
                value={blockForm.reason}
                onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
              />
            </div>
            <div className="flex justify-end">
              <button className="btn !px-4 !py-2 text-xs">Save block</button>
            </div>
          </form>
        )}

        {blocks.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No active service or leave blocks right now.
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

      {breakdownVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitBreakdown}
            className="animate-toast-in w-full max-w-md space-y-4 rounded-2xl border border-amber-300 bg-white p-6 shadow-2xl"
          >
            <div>
              <h3 className="text-lg font-bold text-navy-900">Report Breakdown</h3>
              <p className="text-xs text-slate-500">
                {breakdownVehicle.name} ({breakdownVehicle.registrationNo}) — booked lessons move to another free {breakdownVehicle.type} automatically.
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
              placeholder="Reason (e.g. Flat tyre)"
              value={breakdownForm.reason}
              onChange={(e) => setBreakdownForm({ ...breakdownForm, reason: e.target.value })}
            />
            <div className="flex justify-end gap-2 border-t border-navy-100 pt-3">
              <button type="button" onClick={() => setBreakdownVehicle(null)} className="btn-outline !py-2 text-sm">
                Cancel
              </button>
              <button disabled={breakdownBusy} className="btn !py-2 text-sm">
                {breakdownBusy ? 'Moving...' : 'Block & Move Lessons'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={!!deleteBlockTarget}
        title="Remove block?"
        message={`Open up "${deleteBlockTarget?.reason}" so bookings can resume.`}
        confirmLabel="Remove"
        cancelLabel="Keep"
        danger
        onConfirm={executeDeleteBlock}
        onCancel={() => setDeleteBlockTarget(null)}
      />
    </div>
  );
}
