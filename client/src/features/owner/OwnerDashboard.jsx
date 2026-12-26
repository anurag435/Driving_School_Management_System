import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import { useToast } from '../../components/Toast';
import GstBillModal from '../payments/GstBillModal';

const formatInr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const COURSE_LABEL = {
  'two-wheeler': 'Two-Wheeler',
  car: 'Car Learner',
  'car-licence': 'Car + Licence',
  refresher: 'Refresher',
};

export default function OwnerDashboard({ refreshKey = 0 }) {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [bill, setBill] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/owner/overview');
      setData(res.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not load owner analytics', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const openBill = async (paymentId) => {
    try {
      const res = await api.get(`/payments/${paymentId}/bill`);
      setBill(res.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not load GST bill', 'error');
    }
  };

  if (!data) {
    return <p className="card py-12 text-center text-sm text-slate-500">Loading owner analytics...</p>;
  }

  const { revenue, funnel, byMethod, byCourse, pendingDues, recentPayments, instructorStats, vehicleStats } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">Owner Executive Dashboard</h2>
          <p className="text-xs text-slate-500">
            Exclusive to Owner role (Office receives 403 Forbidden on <code>/api/owner/overview</code>).
          </p>
        </div>
        <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
          Owner Only View
        </span>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card border-t-4 border-t-emerald-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Total income collected</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-700">
            {formatInr(revenue.totalCollected)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {revenue.collectionRate}% of {formatInr(revenue.totalBilled)} billed
          </p>
        </div>
        <div className="card border-t-4 border-t-amber-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Pending dues</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-700">
            {formatInr(revenue.totalDues)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {pendingDues.length} learner{pendingDues.length === 1 ? '' : 's'} with balance
          </p>
        </div>
        <div className="card border-t-4 border-t-navy-700 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">GST collected (18%)</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">
            {formatInr(revenue.gstCollected)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Taxable base: {formatInr(revenue.baseCollected)}
          </p>
        </div>
        <div className="card border-t-4 border-t-navy-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Enquiry conversion</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">{funnel.conversionRate}%</p>
          <p className="mt-1 text-xs text-slate-500">
            {funnel.enrolled} enrolled out of {funnel.total} enquiries
          </p>
        </div>
      </div>

      {/* Funnel + Payment Modes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4">
          <h3 className="text-lg font-bold text-navy-900">Enquiry Conversion Funnel</h3>
          <div className="space-y-3">
            {[
              ['New leads', funnel.new, 'bg-navy-500'],
              ['Trial scheduled', funnel.trial, 'bg-amber-500'],
              ['Enrolled', funnel.enrolled, 'bg-emerald-600'],
              ['Lost', funnel.lost, 'bg-slate-400'],
            ].map(([label, count, color]) => {
              const pct = funnel.total ? Math.round((count / funnel.total) * 100) : 0;
              return (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-600">
                    <span>{label}</span>
                    <span>
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-navy-50">
                    <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card space-y-4">
          <h3 className="text-lg font-bold text-navy-900">Income by Payment Mode</h3>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(byMethod).map(([mode, amount]) => (
              <div
                key={mode}
                className="rounded-xl border border-navy-100 bg-navy-50/40 p-3.5 transition hover:border-navy-300"
              >
                <p className="text-xs font-semibold uppercase text-slate-500">{mode}</p>
                <p className="mt-1 text-xl font-extrabold text-navy-900">{formatInr(amount)}</p>
              </div>
            ))}
          </div>
          <div className="border-t border-navy-100 pt-3">
            <h4 className="mb-2 text-xs font-semibold text-slate-500 uppercase">By Course</h4>
            <div className="space-y-1.5 text-xs">
              {byCourse.map((c) => (
                <div key={c.course} className="flex items-center justify-between rounded-lg bg-navy-50/30 px-3 py-2">
                  <span className="font-semibold text-navy-900">
                    {COURSE_LABEL[c.course] || c.course} ({c.learners})
                  </span>
                  <span className="text-slate-600">
                    <strong className="text-emerald-700">{formatInr(c.collected)}</strong>
                    {c.dues > 0 && <span className="ml-2 text-amber-700">· Due {formatInr(c.dues)}</span>}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Pending Dues + Recent GST Bills */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-3">
          <h3 className="text-lg font-bold text-navy-900">Pending Dues ({pendingDues.length})</h3>
          {pendingDues.length === 0 ? (
            <p className="py-6 text-center text-sm text-emerald-700">All learner fees are fully collected!</p>
          ) : (
            <ul className="space-y-2">
              {pendingDues.map((d) => (
                <li
                  key={d._id}
                  className="flex items-center justify-between rounded-xl border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50/30 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-bold text-navy-900">{d.name}</p>
                    <p className="text-xs text-slate-500">
                      {d.phone} · Paid {formatInr(d.amountPaid)} / {formatInr(d.fee)}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                    Due {formatInr(d.due)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card space-y-3">
          <h3 className="text-lg font-bold text-navy-900">
            Recent GST Invoices ({revenue.invoiceCount})
          </h3>
          {recentPayments.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No payments recorded yet.</p>
          ) : (
            <ul className="space-y-2">
              {recentPayments.map((p) => (
                <li
                  key={p._id}
                  className="flex items-center justify-between rounded-xl border border-navy-100 bg-white px-4 py-2.5 text-sm transition hover:border-navy-300"
                >
                  <div>
                    <p className="font-semibold text-navy-900">
                      {p.invoiceNo} · {p.learner?.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(p.paidAt).toLocaleDateString('en-IN')} ·{' '}
                      <span className="uppercase">{p.method}</span> · GST {formatInr(p.gstAmount)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openBill(p._id)}
                    className="btn-outline !px-2.5 !py-1 text-xs"
                  >
                    {formatInr(p.totalAmount)} · Bill
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Instructor & Fleet Utilization */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-3">
          <h3 className="text-lg font-bold text-navy-900">Instructor Performance</h3>
          <ul className="space-y-2">
            {instructorStats.map((i) => (
              <li
                key={i._id}
                className="flex items-center justify-between rounded-xl border border-navy-100 bg-navy-50/30 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-bold text-navy-900">
                    {i.name}{' '}
                    {i.gender === 'female' && (
                      <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                        Female Instructor
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    {i.booked} booked · {i.completed} completed · {i.cancelled} cancelled
                  </p>
                </div>
                <span className="rounded-full bg-navy-100 px-3 py-1 text-xs font-bold text-navy-800">
                  {i.avgRating ? `★ ${i.avgRating}/5` : 'Unrated'}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card space-y-3">
          <h3 className="text-lg font-bold text-navy-900">Fleet Utilization</h3>
          <ul className="space-y-2">
            {vehicleStats.map((v) => (
              <li
                key={v._id}
                className="flex items-center justify-between rounded-xl border border-navy-100 bg-navy-50/30 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-bold text-navy-900">{v.name}</p>
                  <p className="text-xs text-slate-500">
                    {v.registrationNo} · <span className="capitalize">{v.type}</span>
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-600">
                  {v.booked} booked · {v.completed} done
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <GstBillModal bill={bill} onClose={() => setBill(null)} />
    </div>
  );
}
