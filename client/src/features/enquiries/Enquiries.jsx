import { useEffect, useState } from 'react';
import api from '../../api/axios';

const COURSES = { 'two-wheeler': 'Two-Wheeler', car: 'Car Learner', 'car-licence': 'Car + Licence', refresher: 'Refresher' };
const BADGE = { new: 'bg-sky-100 text-sky-700', trial: 'bg-amber-100 text-amber-700', enrolled: 'bg-green-100 text-green-700', lost: 'bg-slate-200 text-slate-600' };
const EMPTY = { name: '', phone: '', course: 'car', hasLearnerLicence: false, pickupAddress: '', trialAt: '' };

export default function Enquiries() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const fail = (err) => setError(err.response?.data?.message || 'Cannot reach the server');
  const load = () => api.get('/enquiries').then((res) => setList(res.data)).catch(fail);
  useEffect(() => { load(); }, []);

  const set = (key, value) => setForm({ ...form, [key]: value });

  const add = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const trialAt = form.trialAt && new Date(form.trialAt).toISOString();
      await api.post('/enquiries', { ...form, trialAt });
      setForm(EMPTY);
      load();
    } catch (err) { fail(err); }
  };

  const enrol = async (id) => {
    setError('');
    try {
      await api.post(`/enquiries/${id}/enrol`);
      load();
    } catch (err) { fail(err); }
  };

  const shown = list.filter((x) => `${x.name} ${x.phone}`.toLowerCase().includes(search.toLowerCase()));
  const count = (status) => list.filter((x) => x.status === status).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {[['Total enquiries', list.length], ['On trial', count('trial')], ['Enrolled', count('enrolled')]].map(([label, value]) => (
          <div key={label} className="card">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="text-3xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}

      <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
        <form onSubmit={add} className="card space-y-3">
          <h2 className="text-lg font-bold">New enquiry</h2>
          <input required className="input" placeholder="Name" value={form.name} onChange={(e) => set('name', e.target.value)} />
          <input required pattern="\d{10}" className="input" placeholder="Phone (10 digits)" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          <select className="input" value={form.course} onChange={(e) => set('course', e.target.value)}>
            {Object.entries(COURSES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
          <input className="input" placeholder="Pick-up address" value={form.pickupAddress} onChange={(e) => set('pickupAddress', e.target.value)} />
          <label className="block text-sm">Trial lesson (optional)
            <input type="datetime-local" className="input mt-1" value={form.trialAt} onChange={(e) => set('trialAt', e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.hasLearnerLicence} onChange={(e) => set('hasLearnerLicence', e.target.checked)} />
            Has learner’s licence
          </label>
          <button className="btn w-full">Add enquiry</button>
        </form>

        <div className="card">
          <input className="input" placeholder="Search name or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
          {shown.length === 0 && <p className="py-8 text-center text-slate-500">No enquiries found.</p>}
          <ul className="divide-y divide-slate-100">
            {shown.map((x) => (
              <li key={x._id} className="flex items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-semibold">{x.name}</p>
                  <p className="text-sm text-slate-500">
                    {x.phone} · {COURSES[x.course]}
                    {x.trialAt && ` · trial ${new Date(x.trialAt).toLocaleString('en-IN')}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${BADGE[x.status]}`}>{x.status}</span>
                  {x.status !== 'enrolled' && <button onClick={() => enrol(x._id)} className="btn !py-1 text-sm">Enrol</button>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}