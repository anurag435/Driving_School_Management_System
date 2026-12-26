import { useEffect, useState } from 'react';
import api from '../../api/axios';

const COURSES = {
  'two-wheeler': 'Two-Wheeler',
  car: 'Car Learner',
  'car-licence': 'Car + Licence',
  refresher: 'Refresher',
};

const BADGE = {
  new: 'bg-eggplant-50 text-eggplant-700 ring-1 ring-eggplant-200',
  trial: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  enrolled: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  lost: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

const EMPTY = {
  name: '',
  phone: '',
  email: '',
  course: 'car',
  hasLearnerLicence: false,
  pickupAddress: '',
  trialAt: '',
};

export default function Enquiries({ onChanged }) {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fail = (err) =>
    setError(
      err.response?.data?.message ||
        (err.response ? `Request failed (${err.response.status})` : 'Cannot reach the server')
    );

  const load = () => api.get('/enquiries').then((res) => setList(res.data)).catch(fail);
  useEffect(() => {
    load();
  }, []);

  const set = (key, value) => setForm({ ...form, [key]: value });

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  const add = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const trialAt = form.trialAt && new Date(form.trialAt).toISOString();
      await api.post('/enquiries', { ...form, trialAt });
      setForm(EMPTY);
      flash('Enquiry added.');
      load();
    } catch (err) {
      fail(err);
    }
  };

  const enrol = async (id) => {
    setError('');
    try {
      await api.post(`/enquiries/${id}/enrol`);
      flash('Learner enrolled! Ready to book lessons.');
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const updateStatus = async (id, status) => {
    setError('');
    try {
      await api.patch(`/enquiries/${id}`, { status });
      flash(`Status updated to ${status}.`);
      load();
    } catch (err) {
      fail(err);
    }
  };

  const remove = async (id, name) => {
    if (!window.confirm(`Delete enquiry for ${name}?`)) return;
    setError('');
    try {
      await api.delete(`/enquiries/${id}`);
      flash('Enquiry deleted.');
      load();
    } catch (err) {
      fail(err);
    }
  };

  const shown = list.filter((x) =>
    `${x.name} ${x.phone} ${x.pickupAddress || ''}`.toLowerCase().includes(search.toLowerCase())
  );
  const count = (status) => list.filter((x) => x.status === status).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        {[
          ['Total enquiries', list.length],
          ['New leads', count('new')],
          ['On trial', count('trial')],
          ['Enrolled', count('enrolled')],
        ].map(([label, value]) => (
          <div key={label} className="card border-t-4 border-t-eggplant-700 hover:-translate-y-0.5">
            <p className="text-sm font-medium text-slate-500">{label}</p>
            <p className="mt-1 text-3xl font-extrabold text-eggplant-900">{value}</p>
          </div>
        ))}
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

      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <form onSubmit={add} className="card space-y-3">
          <h2 className="text-lg font-bold text-eggplant-900">New enquiry</h2>
          <input
            required
            className="input"
            placeholder="Name"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
          />
          <input
            required
            pattern="\d{10}"
            className="input"
            placeholder="Phone (10 digits)"
            value={form.phone}
            onChange={(e) => set('phone', e.target.value)}
          />
          <input
            type="email"
            className="input"
            placeholder="Email (optional — auto-links learner login)"
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
          />
          <select className="input" value={form.course} onChange={(e) => set('course', e.target.value)}>
            {Object.entries(COURSES).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Pick-up address (Pune area)"
            value={form.pickupAddress}
            onChange={(e) => set('pickupAddress', e.target.value)}
          />
          <label className="block text-sm font-medium text-slate-700">
            Trial lesson (optional)
            <input
              type="datetime-local"
              className="input mt-1 font-normal"
              value={form.trialAt}
              onChange={(e) => set('trialAt', e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="accent-eggplant-700"
              checked={form.hasLearnerLicence}
              onChange={(e) => set('hasLearnerLicence', e.target.checked)}
            />
            Has learner’s licence
          </label>
          <button className="btn w-full">Add enquiry</button>
        </form>

        <div className="card">
          <input
            className="input mb-2"
            placeholder="Search name, phone, or area"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {shown.length === 0 && (
            <p className="py-8 text-center text-slate-500">No enquiries found.</p>
          )}
          <ul className="divide-y divide-eggplant-50">
            {shown.map((x) => (
              <li
                key={x._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-4 transition hover:bg-eggplant-50/60"
              >
                <div>
                  <p className="font-semibold text-eggplant-900">{x.name}</p>
                  <p className="text-sm text-slate-500">
                    {x.phone} · {COURSES[x.course]}
                    {x.pickupAddress && ` · ${x.pickupAddress}`}
                  </p>
                  {x.trialAt && (
                    <p className="mt-0.5 text-xs text-eggplant-700">
                      Trial: {new Date(x.trialAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {x.status === 'enrolled' ? (
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${BADGE.enrolled}`}>
                      enrolled
                    </span>
                  ) : (
                    <>
                      <select
                        aria-label={`Status for ${x.name}`}
                        value={x.status}
                        onChange={(e) => updateStatus(x._id, e.target.value)}
                        className="cursor-pointer rounded-full border border-eggplant-200 bg-white px-2.5 py-1 text-xs font-semibold capitalize text-eggplant-800 outline-none transition hover:border-eggplant-500"
                      >
                        <option value="new">new</option>
                        <option value="trial">trial</option>
                        <option value="lost">lost</option>
                      </select>
                      <button onClick={() => enrol(x._id)} className="btn !px-3 !py-1.5 text-xs">
                        Enrol
                      </button>
                      <button
                        onClick={() => remove(x._id, x.name)}
                        className="cursor-pointer rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 hover:text-red-700"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
