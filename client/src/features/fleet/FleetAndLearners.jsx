import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';

const EMPTY_VEHICLE = {
  name: '',
  type: 'car',
  registrationNo: '',
  transmission: 'manual',
};

const formatInr = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export default function FleetAndLearners({ onChanged }) {
  const [vehicles, setVehicles] = useState([]);
  const [learners, setLearners] = useState([]);
  const [unlinkedUsers, setUnlinkedUsers] = useState([]);
  const [selectedUserByLearner, setSelectedUserByLearner] = useState({});
  const [form, setForm] = useState(EMPTY_VEHICLE);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fail = (err) =>
    setError(
      err.response?.data?.message ||
        (err.response ? `Request failed (${err.response.status})` : 'Cannot reach the server')
    );

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const load = useCallback(async () => {
    try {
      const [vRes, mRes, uRes] = await Promise.all([
        api.get('/lessons/vehicles'),
        api.get('/lessons/meta'),
        api.get('/lessons/unlinked-users'),
      ]);
      setVehicles(vRes.data);
      setLearners(mRes.data.learners);
      setUnlinkedUsers(uRes.data);
    } catch (err) {
      fail(err);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addVehicle = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/lessons/vehicles', form);
      setForm(EMPTY_VEHICLE);
      flash('Vehicle added to fleet.');
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const toggle = async (v) => {
    setError('');
    try {
      await api.patch(`/lessons/vehicles/${v._id}`, { active: !v.active });
      flash(`${v.name} marked ${v.active ? 'inactive' : 'active'}.`);
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const toggleFee = async (l) => {
    setError('');
    try {
      await api.patch(`/lessons/learners/${l._id}/fee`, { feePaid: !l.feePaid });
      flash(`Fee for ${l.name} marked ${l.feePaid ? 'pending' : 'paid'}.`);
      load();
    } catch (err) {
      fail(err);
    }
  };

  const linkAccount = async (learnerId) => {
    const userId = selectedUserByLearner[learnerId];
    if (!userId) return;
    setError('');
    try {
      await api.patch(`/lessons/learners/${learnerId}/link-user`, { userId });
      setSelectedUserByLearner((prev) => ({ ...prev, [learnerId]: '' }));
      flash('Login account linked! That learner can now log in and book lessons.');
      load();
    } catch (err) {
      fail(err);
    }
  };

  const unlinkAccount = async (learner) => {
    if (!window.confirm(`Unlink ${learner.user?.email} from ${learner.name}?`)) return;
    setError('');
    try {
      await api.patch(`/lessons/learners/${learner._id}/link-user`, { userId: null });
      flash('Login account unlinked.');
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
        <div className="card border-t-4 border-t-eggplant-700 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Enrolled learners</p>
          <p className="mt-1 text-3xl font-extrabold text-eggplant-900">{learners.length}</p>
        </div>
        <div className="card border-t-4 border-t-eggplant-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Active fleet</p>
          <p className="mt-1 text-3xl font-extrabold text-eggplant-900">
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

      {unlinkedUsers.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>{unlinkedUsers.length} registered learner login{unlinkedUsers.length > 1 ? 's' : ''}</strong>{' '}
          not linked to an enrolled package yet:{' '}
          <span className="font-medium">
            {unlinkedUsers.map((u) => u.email).join(', ')}
          </span>
          . Select one below to link it to an enrolled learner card.
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <form onSubmit={addVehicle} className="card space-y-3">
          <h2 className="text-lg font-bold text-eggplant-900">Add fleet vehicle</h2>
          <input
            required
            className="input"
            placeholder="Model name (e.g. Maruti Baleno #3)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            required
            className="input uppercase"
            placeholder="Registration (e.g. MH-12-FG-1003)"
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
          <h2 className="mb-3 text-lg font-bold text-eggplant-900">Fleet ({vehicles.length})</h2>
          <ul className="divide-y divide-eggplant-50">
            {vehicles.map((v) => (
              <li
                key={v._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-3.5 transition hover:bg-eggplant-50/60"
              >
                <div>
                  <p className="font-semibold text-eggplant-900">{v.name}</p>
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

      <div className="card">
        <h2 className="mb-4 text-lg font-bold text-eggplant-900">
          Enrolled learners ({learners.length})
        </h2>
        {learners.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No enrolled learners yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {learners.map((l) => {
              const pct = Math.min(100, Math.round((l.lessonsUsed / (l.lessonsTotal || 1)) * 100));
              return (
                <div
                  key={l._id}
                  className="flex flex-col justify-between rounded-xl border border-eggplant-100 bg-eggplant-50/30 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-eggplant-300 hover:bg-white hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-eggplant-900">{l.name}</p>
                        <p className="text-xs text-slate-500">
                          {l.phone} · {l.course}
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
                    <p className="mt-1 text-xs text-eggplant-700">{l.pickupAddress || 'Pune'}</p>
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-xs font-medium text-slate-600">
                        <span>Used: {l.lessonsUsed}</span>
                        <span>Total: {l.lessonsTotal}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-eggplant-100">
                        <div
                          className="h-full rounded-full bg-eggplant-700 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 border-t border-eggplant-100 pt-3">
                    {l.user ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                          Linked: {l.user.email}
                        </span>
                        <button
                          onClick={() => unlinkAccount(l)}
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
    </div>
  );
}
