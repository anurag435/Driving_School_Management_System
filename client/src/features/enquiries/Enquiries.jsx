import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import ConfirmModal from '../../components/ConfirmModal';
import { useToast } from '../../components/Toast';

const COURSES = {
  'two-wheeler': 'Two-Wheeler (₹3,500 · 10 × 30 min)',
  car: 'Car Learner (₹7,500 · 20 × 45 min)',
  'car-licence': 'Car + Licence (₹10,500 · 20 × 45 min + RTO)',
  refresher: 'Refresher (₹700 · 1 × 60 min)',
};

const COURSE_CARDS = [
  {
    id: 'two-wheeler',
    title: 'Two-Wheeler',
    price: '₹3,500',
    detail: '10 × 30 min scooter lessons + 1 road signs class',
  },
  {
    id: 'car',
    title: 'Car Learner',
    price: '₹7,500',
    detail: '20 × 45 min dual-control car · home pickup · theory · 4 simulator sessions',
  },
  {
    id: 'car-licence',
    title: 'Car + Licence',
    price: '₹10,500',
    detail: 'Everything in Car Learner + licence forms, RTO booking (₹1,000 govt. fee apart) & test car',
  },
  {
    id: 'refresher',
    title: 'Refresher',
    price: '₹700 / lesson',
    detail: 'One-hour (60 min) lesson for existing licence holders',
  },
];

const BADGE = {
  new: 'bg-navy-50 text-navy-700 ring-1 ring-navy-200',
  trial: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  enrolled: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  lost: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

const EMPTY = {
  name: '',
  phone: '',
  email: '',
  source: 'call',
  course: 'car',
  hasLearnerLicence: false,
  prefersFemaleInstructor: false,
  pickupAddress: '',
  trialAt: '',
};

export default function Enquiries({ onChanged }) {
  const { showToast } = useToast();
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  const fail = useCallback(
    (err) =>
      showToast(
        err.response?.data?.message ||
          (err.response ? `Request failed (${err.response.status})` : 'Cannot reach the server'),
        'error'
      ),
    [showToast]
  );

  const load = useCallback(
    () => api.get('/enquiries').then((res) => setList(res.data)).catch(fail),
    [fail]
  );

  useEffect(() => {
    load();
  }, [load]);

  const set = (key, value) => setForm({ ...form, [key]: value });

  const add = async (e) => {
    e.preventDefault();
    try {
      const trialAt = form.trialAt && new Date(form.trialAt).toISOString();
      await api.post('/enquiries', { ...form, trialAt });
      setForm(EMPTY);
      showToast('Enquiry added.');
      load();
    } catch (err) {
      fail(err);
    }
  };

  const enrol = async (id) => {
    try {
      await api.post(`/enquiries/${id}/enrol`);
      showToast('Learner enrolled! Ready to book lessons.');
      load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/enquiries/${id}`, { status });
      showToast(`Status updated to ${status}.`);
      load();
    } catch (err) {
      fail(err);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    try {
      await api.delete(`/enquiries/${confirmDelete._id}`);
      showToast(`Deleted enquiry for ${confirmDelete.name}.`);
      setConfirmDelete(null);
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
          <div key={label} className="card border-t-4 border-t-navy-700 hover:-translate-y-0.5">
            <p className="text-sm font-medium text-slate-500">{label}</p>
            <p className="mt-1 text-3xl font-extrabold text-navy-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {COURSE_CARDS.map((c) => (
          <div
            key={c.id}
            onClick={() => set('course', c.id)}
            className={`cursor-pointer rounded-xl border p-3.5 transition hover:-translate-y-0.5 hover:shadow-sm ${
              form.course === c.id
                ? 'border-amber-500 bg-amber-50/50 ring-1 ring-amber-300'
                : 'border-navy-100 bg-white hover:border-navy-300'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-bold text-navy-900">{c.title}</p>
              <p className="text-xs font-extrabold text-amber-700">{c.price}</p>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-slate-500">{c.detail}</p>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <form onSubmit={add} className="card space-y-3">
          <h2 className="text-lg font-bold text-navy-900">New enquiry</h2>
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
          <select className="input" value={form.source} onChange={(e) => set('source', e.target.value)}>
            <option value="call">Source: Phone Call</option>
            <option value="walk-in">Source: Walk-in</option>
            <option value="whatsapp">Source: WhatsApp</option>
          </select>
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
              className="accent-navy-700"
              checked={form.hasLearnerLicence}
              onChange={(e) => set('hasLearnerLicence', e.target.checked)}
            />
            Has learner’s licence
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="accent-amber-600"
              checked={form.prefersFemaleInstructor}
              onChange={(e) => set('prefersFemaleInstructor', e.target.checked)}
            />
            Prefers woman instructor
          </label>
          <button className="btn w-full">Add enquiry</button>
        </form>

        <div className="card space-y-4">
          <input
            className="input"
            placeholder="Search name, phone, or area"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {shown.length === 0 && (
            <p className="py-8 text-center text-slate-500">No enquiries found.</p>
          )}
          <ul className="space-y-3">
            {shown.map((x) => (
              <li
                key={x._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-100 border-l-4 border-l-navy-600 bg-white p-4 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-navy-300 hover:shadow-md"
              >
                <div>
                  <p className="font-semibold text-navy-900">{x.name}</p>
                  <p className="text-sm text-slate-500">
                    {x.phone} · <span className="capitalize">{x.source || 'call'}</span> · {COURSES[x.course]}
                    {x.pickupAddress && ` · ${x.pickupAddress}`}
                  </p>
                  {x.email && <p className="text-xs text-slate-400">{x.email}</p>}
                  {x.prefersFemaleInstructor && (
                    <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                      Woman instructor requested
                    </span>
                  )}
                  {x.trialAt && (
                    <p className="mt-0.5 text-xs font-medium text-navy-700">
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
                        className="cursor-pointer rounded-full border border-navy-200 bg-white px-2.5 py-1 text-xs font-semibold capitalize text-navy-800 outline-none transition hover:border-navy-500"
                      >
                        <option value="new">new</option>
                        <option value="trial">trial</option>
                        <option value="lost">lost</option>
                      </select>
                      <button onClick={() => enrol(x._id)} className="btn !px-3 !py-1.5 text-xs">
                        Enrol
                      </button>
                      <button
                        onClick={() => setConfirmDelete(x)}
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

      <ConfirmModal
        open={!!confirmDelete}
        title="Delete enquiry?"
        message={`This will permanently remove the enquiry for ${confirmDelete?.name}.`}
        confirmLabel="Delete enquiry"
        cancelLabel="Keep"
        danger
        onConfirm={executeDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
