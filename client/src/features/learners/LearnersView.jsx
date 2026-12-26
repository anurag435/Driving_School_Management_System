import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import ConfirmModal from '../../components/ConfirmModal';
import SignaturePad from '../../components/SignaturePad';
import GstBillModal from '../payments/GstBillModal';
import { useToast } from '../../components/Toast';
import { DashboardSkeleton } from '../../components/Skeleton';
import { CopyIcon, ListIcon, ShieldIcon, UserIcon } from '../../components/Icons';

const COURSE_OPTIONS = [
  { id: 'two-wheeler', label: 'Two-Wheeler', meta: '₹3,500 · 10 × 30 min scooter' },
  { id: 'car', label: 'Car Learner', meta: '₹7,500 · 20 × 45 min car + 4 sim' },
  { id: 'car-licence', label: 'Car + Licence', meta: '₹10,500 · 20 × 45 min + RTO (₹1k govt.)' },
  { id: 'refresher', label: 'Refresher', meta: '₹700 · 1 × 60 min lesson' },
];

const COURSE_LABEL = {
  'two-wheeler': 'Two-Wheeler',
  car: 'Car Learner',
  'car-licence': 'Car + Licence',
  refresher: 'Refresher (1 hr)',
};

const DOC_LABELS = [
  ['aadhaarSubmitted', 'Aadhaar'],
  ['ageProofSubmitted', 'Age Proof'],
  ['llCopySubmitted', 'LL Copy'],
  ['photosSubmitted', 'Photos'],
  ['form1aSubmitted', 'Form 1A'],
];

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  course: 'car',
  pickupAddress: '',
  hasLearnerLicence: false,
  llIssuedDate: '',
  prefersFemaleInstructor: false,
};

const formatInr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const toDateInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');
const formatDateShort = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

function LicenceBadge({ info }) {
  if (!info || info.state === 'not_issued') {
    return (
      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
        LL pending
      </span>
    );
  }
  if (info.state === 'waiting') {
    return (
      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
        Wait {info.daysUntilEligible}d
      </span>
    );
  }
  if (info.state === 'expiring_soon') {
    return (
      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-300">
        Exp in {info.daysUntilExpiry}d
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
      DL Eligible · {formatDateShort(info.llExpiresAt)}
    </span>
  );
}

export default function LearnersView({ refreshKey = 0, onChanged }) {
  const { showToast } = useToast();
  const [learners, setLearners] = useState(null);
  const [payments, setPayments] = useState([]);
  const [unlinkedUsers, setUnlinkedUsers] = useState([]);
  const [selectedUserByLearner, setSelectedUserByLearner] = useState({});
  const [form, setForm] = useState(EMPTY_FORM);
  const [showAdd, setShowAdd] = useState(false);
  const [viewMode, setViewMode] = useState('cards');
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [expandedLearner, setExpandedLearner] = useState(null);
  const [busy, setBusy] = useState(false);

  const [payLearner, setPayLearner] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'upi', reference: '', note: '' });
  const [payBusy, setPayBusy] = useState(false);
  const [activeBill, setActiveBill] = useState(null);
  const [unlinkTarget, setUnlinkTarget] = useState(null);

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
      const [metaRes, unlinkedRes, payRes] = await Promise.all([
        api.get('/lessons/meta'),
        api.get('/lessons/unlinked-users'),
        api.get('/payments'),
      ]);
      setLearners(metaRes.data.learners || []);
      setUnlinkedUsers(unlinkedRes.data || []);
      setPayments(payRes.data || []);
    } catch (err) {
      fail(err);
    }
  }, [fail]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const addLearner = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post('/lessons/learners', form);
      setForm(EMPTY_FORM);
      setShowAdd(false);
      showToast(
        res.data.user
          ? `${res.data.name} added & linked to ${res.data.user.email}.`
          : `${res.data.name} added.`
      );
      await load();
      onChanged?.();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const updateRto = async (learnerId, patch, msg) => {
    try {
      await api.patch(`/lessons/learners/${learnerId}/rto`, patch);
      showToast(msg);
      await load();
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
      showToast('Login account linked.');
      await load();
      onChanged?.();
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
      await load();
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
      showToast(`Invoice ${res.data.invoiceNo} created.`);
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

  const addExtra = async (learner) => {
    try {
      await api.post(`/lessons/learners/${learner._id}/extra-lesson`, { price: 450 });
      showToast(`Added 1 extra lesson (+₹450) for ${learner.name}.`);
      await load();
      onChanged?.();
    } catch (err) {
      fail(err);
    }
  };

  const copyParentLink = async (learner) => {
    if (!learner.parentShareToken) return;
    const url = `${window.location.origin}/progress/${learner.parentShareToken}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Parent progress link copied.');
    } catch {
      showToast(url, 'warning');
    }
  };

  if (learners === null) {
    return <DashboardSkeleton cards={4} />;
  }

  const shown = learners.filter((l) => {
    if (courseFilter !== 'all' && l.course !== courseFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return `${l.name} ${l.phone} ${l.email || ''} ${l.pickupAddress || ''} ${l.course || ''}`
      .toLowerCase()
      .includes(q);
  });

  const linkedCount = learners.filter((l) => !!l.user).length;
  const totalCollected = learners.reduce((s, l) => s + (l.amountPaid || 0), 0);
  const totalDue = learners.reduce((s, l) => s + (l.balanceDue || 0), 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card border-t-4 border-t-navy-700 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Total learners</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">{learners.length}</p>
        </div>
        <div className="card border-t-4 border-t-navy-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Linked logins</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">
            {linkedCount}
            <span className="ml-1 text-base font-medium text-slate-400">/ {learners.length}</span>
          </p>
        </div>
        <div className="card border-t-4 border-t-emerald-600 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Fees collected</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-700">{formatInr(totalCollected)}</p>
        </div>
        <div className="card border-t-4 border-t-[#c27d38] hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Fees pending</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-700">{formatInr(totalDue)}</p>
        </div>
      </div>

      {unlinkedUsers.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          <strong>{unlinkedUsers.length} registered login{unlinkedUsers.length > 1 ? 's' : ''}</strong> waiting to be linked:{' '}
          <span className="font-medium">{unlinkedUsers.map((u) => u.email).join(', ')}</span>.
        </div>
      )}

      {showAdd && (
        <form onSubmit={addLearner} className="animate-toast-in card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserIcon className="h-5 w-5 text-navy-700" />
              <h2 className="text-lg font-bold text-navy-900">Add new learner</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="cursor-pointer rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-navy-50 hover:text-navy-900"
            >
              ✕
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input
              required
              className="input"
              placeholder="Full name"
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
              placeholder="Email (optional, links login)"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
            />
            <select
              className="input text-sm"
              value={form.course}
              onChange={(e) => set('course', e.target.value)}
            >
              {COURSE_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} — {c.meta}
                </option>
              ))}
            </select>
            <input
              className="input"
              placeholder="Pick-up address (Pune area)"
              value={form.pickupAddress}
              onChange={(e) => set('pickupAddress', e.target.value)}
            />
            <input
              type="date"
              title="LL issued date (optional)"
              className="input text-sm"
              value={form.llIssuedDate}
              onChange={(e) => set('llIssuedDate', e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-4 text-sm text-slate-700">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="accent-navy-700"
                  checked={form.hasLearnerLicence || !!form.llIssuedDate}
                  onChange={(e) => set('hasLearnerLicence', e.target.checked)}
                />
                Has learner’s licence
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="accent-navy-700"
                  checked={form.prefersFemaleInstructor}
                  onChange={(e) => set('prefersFemaleInstructor', e.target.checked)}
                />
                Prefers woman instructor
              </label>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="btn-outline !py-2 text-sm">
                Cancel
              </button>
              <button disabled={busy} className="btn !py-2 text-sm">
                {busy ? 'Saving...' : 'Save learner'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldIcon className="h-5 w-5 text-navy-700" />
            <h2 className="text-lg font-bold text-navy-900">All learners ({shown.length})</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-navy-200 bg-navy-50/50 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === 'cards' ? 'bg-navy-700 text-white' : 'text-navy-800 hover:bg-navy-100'
                }`}
              >
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === 'table' ? 'bg-navy-700 text-white' : 'text-navy-800 hover:bg-navy-100'
                }`}
              >
                <ListIcon className="h-3.5 w-3.5" /> Table
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowAdd((s) => !s)}
              className="btn !px-3.5 !py-1.5 text-xs"
            >
              {showAdd ? 'Hide form' : '+ Add learner'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            className="input min-w-[220px] flex-1 !py-2 text-sm"
            placeholder="Search by name, phone, email, or Pune area..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="flex flex-wrap gap-1.5">
            {[['all', 'All'], ...COURSE_OPTIONS.map((c) => [c.id, c.label])].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCourseFilter(id)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  courseFilter === id
                    ? 'bg-navy-700 text-white shadow-xs'
                    : 'bg-navy-50 text-navy-800 hover:bg-navy-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">No learners match your search.</p>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto rounded-xl border border-navy-100">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-50 text-[11px] font-semibold tracking-wide text-navy-800 uppercase">
                <tr>
                  <th className="px-4 py-3">Learner</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Lessons</th>
                  <th className="px-4 py-3">Fees</th>
                  <th className="px-4 py-3">Licence</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100 bg-white">
                {shown.map((l) => (
                  <tr key={l._id} className="transition hover:bg-navy-50/40">
                    <td className="px-4 py-3">
                      <p className="font-bold text-navy-900">{l.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {l.phone} {l.user ? `· ${l.user.email}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium text-navy-800">
                      {COURSE_LABEL[l.course] || l.course}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <strong>{l.lessonsUsed || 0}</strong> / {l.lessonsTotal}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          (l.balanceDue || 0) <= 0
                            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                            : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                        }`}
                      >
                        {(l.balanceDue || 0) <= 0 ? 'Paid' : `Due ${formatInr(l.balanceDue)}`}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <LicenceBadge info={l.licenceInfo} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        {(l.balanceDue || 0) > 0 && (
                          <button
                            type="button"
                            onClick={() => openPayModal(l)}
                            className="btn !px-2.5 !py-1 text-[11px]"
                          >
                            + Pay
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setViewMode('cards');
                            setExpandedLearner(l._id);
                          }}
                          className="btn-outline !px-2.5 !py-1 text-[11px]"
                        >
                          Manage
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {shown.map((l) => {
              const used = l.lessonsUsed || 0;
              const total = l.lessonsTotal || 1;
              const pct = Math.min(100, Math.round((used / total) * 100));
              const learnerPayments = payments.filter(
                (p) => String(p.learner?._id || p.learner) === String(l._id)
              );
              const docsDone = DOC_LABELS.filter(([k]) => l.documents?.[k]).length;
              const isOpen = expandedLearner === l._id;

              return (
                <li
                  key={l._id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-navy-200 border-l-4 border-l-navy-700 bg-white p-4 shadow-xs transition duration-200 hover:border-navy-400 hover:shadow-md"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-navy-900">
                          {l.name}
                          {l.prefersFemaleInstructor && (
                            <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                              Woman inst.
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          {l.phone} · {COURSE_LABEL[l.course] || l.course}
                          {l.pickupAddress ? ` · ${l.pickupAddress}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            (l.balanceDue || 0) <= 0
                              ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                              : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                          }`}
                        >
                          {(l.balanceDue || 0) <= 0
                            ? `Paid ${formatInr(l.amountPaid)}`
                            : `Due ${formatInr(l.balanceDue)}`}
                        </span>
                        {(l.balanceDue || 0) > 0 && (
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

                    <div>
                      <div className="mb-1 flex justify-between text-xs text-slate-600">
                        <span>
                          <strong>{used}</strong> of {l.lessonsTotal} lessons done
                        </span>
                        <span>Docs {docsDone}/5</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-navy-100">
                        <div
                          className="h-full rounded-full bg-navy-700 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <LicenceBadge info={l.licenceInfo} />
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          l.mockTestPassed
                            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                            : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                        }`}
                      >
                        {l.mockTestPassed
                          ? `Mock passed (${l.mockTestScore ?? '—'}%)`
                          : l.mockTestScore !== undefined
                          ? `Mock ${l.mockTestScore}%`
                          : 'Mock pending'}
                      </span>
                      {l.signature && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                          Signed ✓
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedLearner(isOpen ? null : l._id)}
                        className="btn-outline !px-2.5 !py-1 text-xs"
                      >
                        {isOpen ? 'Hide details' : 'Licence, Docs & Sign'}
                      </button>
                      <button
                        type="button"
                        onClick={() => addExtra(l)}
                        className="btn-outline !px-2.5 !py-1 text-xs"
                      >
                        + Extra (₹450)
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
                          {p.invoiceNo}
                        </button>
                      ))}
                    </div>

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
                                  'LL issue date saved.'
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
                                    {
                                      mockTestScore: v === '' ? null : Number(v),
                                      mockTestDate: new Date().toISOString(),
                                    },
                                    'Mock score saved.'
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
                                `Mock test marked ${!l.mockTestPassed ? 'passed' : 'pending'}.`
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
                                'Preference updated.'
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
                          <p className="mb-1.5 font-semibold text-slate-700">Documents Collected</p>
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
                                      `${label} updated.`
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
                          label={`Signature (${l.name})`}
                          onSave={(sig) => updateRto(l._id, { signature: sig }, 'Signature saved.')}
                        />
                      </div>
                    )}
                  </div>

                  <div className="border-t border-navy-100 pt-2.5 text-xs">
                    {l.user ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                          Login: {l.user.email}
                        </span>
                        <button
                          type="button"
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
                          type="button"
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
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {payLearner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitPayment}
            className="animate-toast-in w-full max-w-md space-y-4 rounded-2xl border border-navy-200 bg-white p-6 shadow-2xl"
          >
            <div>
              <h3 className="text-lg font-bold text-navy-900">Record Payment</h3>
              <p className="text-xs text-slate-500">
                {payLearner.name} · Remaining due: <strong>{formatInr(payLearner.balanceDue)}</strong>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-700">
                Amount (₹ incl. GST)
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
              placeholder="Reference / receipt no. (optional)"
              value={payForm.reference}
              onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
            />
            <input
              className="input text-sm"
              placeholder="Note (e.g. First instalment)"
              value={payForm.note}
              onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
            />
            <div className="flex justify-end gap-2 border-t border-navy-100 pt-3">
              <button type="button" onClick={() => setPayLearner(null)} className="btn-outline !py-2 text-sm">
                Cancel
              </button>
              <button disabled={payBusy} className="btn !py-2 text-sm">
                {payBusy ? 'Saving...' : 'Save & View Bill'}
              </button>
            </div>
          </form>
        </div>
      )}

      <GstBillModal bill={activeBill} onClose={() => setActiveBill(null)} />

      <ConfirmModal
        open={!!unlinkTarget}
        title="Unlink login account?"
        message={`Remove ${unlinkTarget?.user?.email} from ${unlinkTarget?.name}?`}
        confirmLabel="Unlink"
        cancelLabel="Cancel"
        danger
        onConfirm={executeUnlink}
        onCancel={() => setUnlinkTarget(null)}
      />
    </div>
  );
}
