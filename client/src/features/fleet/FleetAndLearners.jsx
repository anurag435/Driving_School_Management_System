import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';

const EMPTY_VEHICLE = {
  name: '',
  type: 'car',
  registrationNo: '',
  transmission: 'manual',
};

export default function FleetAndLearners({ onChanged }) {
  const [vehicles, setVehicles] = useState([]);
  const [learners, setLearners] = useState([]);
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
    setTimeout(() => setNotice(''), 3000);
  };

  const load = useCallback(async () => {
    try {
      const [vRes, mRes] = await Promise.all([
        api.get('/lessons/vehicles'),
        api.get('/lessons/meta'),
      ]);
      setVehicles(vRes.data);
      setLearners(mRes.data.learners);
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

  return (
    <div className="space-y-6">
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
                  className="rounded-xl border border-eggplant-100 bg-eggplant-50/30 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-eggplant-300 hover:bg-white hover:shadow-md"
                >
                  <p className="font-bold text-eggplant-900">{l.name}</p>
                  <p className="text-xs text-slate-500">
                    {l.phone} · {l.course}
                  </p>
                  <p className="mt-0.5 text-xs text-eggplant-700">{l.pickupAddress || 'Pune'}</p>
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
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
