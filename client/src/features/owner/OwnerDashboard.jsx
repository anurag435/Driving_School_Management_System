import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import { useToast } from '../../components/Toast';
import { DashboardSkeleton } from '../../components/Skeleton';
import AnimatedNumber from '../../components/AnimatedNumber';
import GstBillModal from '../payments/GstBillModal';
import { CopyIcon, PrinterIcon } from '../../components/Icons';

const DONUT_COLORS = ['#6b4223', '#b87a3e', '#91643b', '#c7a985'];

const formatInr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const COURSE_LABEL = {
  'two-wheeler': 'Two-Wheeler',
  car: 'Car Learner',
  'car-licence': 'Car + Licence',
  refresher: 'Refresher (1 hr)',
};
const CAT_LABEL = {
  course_fee: 'Course Fees',
  extra_lesson: 'Extra Lessons',
  licence_service: 'Licence Services',
  refresher: 'Refresher Lessons',
};

export default function OwnerDashboard({ refreshKey = 0 }) {
  const { showToast } = useToast();
  const [period, setPeriod] = useState('month');
  const [data, setData] = useState(null);
  const [bill, setBill] = useState(null);
  const [expForm, setExpForm] = useState({ vehicleId: '', category: 'fuel', amount: '', note: '' });
  const [expBusy, setExpBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/owner/overview', { params: { period } });
      setData(res.data);
      setExpForm((prev) => ({
        ...prev,
        vehicleId: prev.vehicleId || res.data.vehicleStats?.[0]?._id || '',
      }));
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not load owner analytics', 'error');
    }
  }, [period, showToast]);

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

  const addExpense = async (e) => {
    e.preventDefault();
    setExpBusy(true);
    try {
      await api.post('/owner/expenses', { ...expForm, amount: Number(expForm.amount) });
      setExpForm((prev) => ({ ...prev, amount: '', note: '' }));
      showToast('Vehicle expense recorded.');
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not add expense', 'error');
    } finally {
      setExpBusy(false);
    }
  };

  const deleteExpense = async (id) => {
    try {
      await api.delete(`/owner/expenses/${id}`);
      showToast('Expense removed.');
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not remove expense', 'error');
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const lines = [
      ['FirstGear Pune - Owner Summary', `Period: ${period}`],
      [],
      ['Metric', 'Value (INR / %)'],
      ['Total Collected', data.revenue.totalCollected],
      ['Taxable Base (School Fee)', data.revenue.baseCollected],
      ['GST Collected (18%)', data.revenue.gstCollected],
      ['Govt RTO Licence Fees (0% GST)', data.revenue.govtFeesCollected],
      ['Pending Dues', data.revenue.totalDues],
      ['Instructor Payouts', data.revenue.totalPayout],
      ['Vehicle Running Costs', data.revenue.totalExpenses],
      ['Enquiry Conversion %', data.funnel.conversionRate],
      ['First-Try Pass Rate %', data.firstTry.rate],
      [],
      ['Course', 'Learners', 'Billed', 'Collected', 'Dues'],
      ...data.byCourse.map((c) => [c.course, c.learners, c.billed, c.collected, c.dues]),
      [],
      ['Instructor', 'Hours Taught', 'Rate/hr', 'Payout', 'Avg Rating'],
      ...data.instructorStats.map((i) => [
        i.name,
        i.hoursTaught,
        i.hourlyRate,
        i.payout,
        i.avgRating ?? 'Unrated',
      ]),
    ];
    const csv = lines.map((r) => r.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `firstgear-owner-report-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Owner report exported as CSV!');
  };

  if (!data) {
    return <DashboardSkeleton cards={4} />;
  }

  const {
    revenue,
    funnel,
    firstTry,
    byMethod,
    byCategory,
    byCourse,
    pendingDues,
    recentPayments,
    recentExpenses,
    instructorStats,
    vehicleStats,
  } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">Owner Executive Dashboard</h2>
          <p className="text-xs text-slate-500">
            Exclusive to Owner role (Office receives 403 Forbidden on <code>/api/owner/overview</code>).
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-navy-200 bg-navy-50/50 p-0.5">
            {[
              ['today', 'Today'],
              ['week', 'This Week'],
              ['month', 'This Month'],
              ['all', 'All Time'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPeriod(id)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  period === id ? 'bg-navy-700 text-white shadow-xs' : 'text-navy-800 hover:bg-navy-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="btn-outline inline-flex items-center gap-1.5 !px-3 !py-1.5 text-xs"
          >
            <CopyIcon className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-outline inline-flex items-center gap-1.5 !px-3 !py-1.5 text-xs"
          >
            <PrinterIcon className="h-3.5 w-3.5" /> Print
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card border-t-4 border-t-emerald-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Income collected</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-700">
            <AnimatedNumber value={revenue.totalCollected} prefix="₹" />
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Govt. fee apart: {formatInr(revenue.govtFeesCollected)} · GST: {formatInr(revenue.gstCollected)}
          </p>
        </div>
        <div className="card border-t-4 border-t-amber-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Pending dues</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-700">
            <AnimatedNumber value={revenue.totalDues} prefix="₹" />
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {pendingDues.length} learner{pendingDues.length === 1 ? '' : 's'} owe balance
          </p>
        </div>
        <div className="card border-t-4 border-t-navy-700 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Payouts & car costs</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">
            <AnimatedNumber value={revenue.totalPayout + revenue.totalExpenses} prefix="₹" />
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Instructors {formatInr(revenue.totalPayout)} · Fleet {formatInr(revenue.totalExpenses)}
          </p>
        </div>
        <div className="card border-t-4 border-t-navy-500 hover:-translate-y-0.5">
          <p className="text-sm font-medium text-slate-500">Conversion · 1st-try pass</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">
            <AnimatedNumber value={funnel.conversionRate} suffix="%" />{' '}
            <span className="text-lg font-bold text-amber-600">
              · <AnimatedNumber value={firstTry.rate} suffix="%" />
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {funnel.enrolled}/{funnel.total} enrolled · {firstTry.passed}/{firstTry.tested} passed 1st try
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4">
          <h3 className="text-lg font-bold text-navy-900">Where Money Came From</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {Object.entries(byCategory).map(([key, amount]) => (
              <div key={key} className="rounded-xl border border-navy-100 bg-navy-50/40 p-3">
                <p className="text-[11px] font-semibold text-slate-500">{CAT_LABEL[key] || key}</p>
                <p className="mt-0.5 text-lg font-extrabold text-navy-900">{formatInr(amount)}</p>
              </div>
            ))}
          </div>
          <div className="border-t border-navy-100 pt-3">
            <h4 className="mb-3 text-xs font-semibold text-slate-500 uppercase">By Payment Mode</h4>
            {(() => {
              const entries = Object.entries(byMethod);
              const totalMode = entries.reduce((s, [, v]) => s + (v || 0), 0);
              let cursor = 0;
              const stops = entries.map(([, v], idx) => {
                const pct = totalMode ? (v / totalMode) * 100 : 25;
                const start = cursor;
                cursor += pct;
                return `${DONUT_COLORS[idx % DONUT_COLORS.length]} ${start.toFixed(1)}% ${cursor.toFixed(1)}%`;
              });
              const gradient = totalMode ? `conic-gradient(${stops.join(', ')})` : 'conic-gradient(#cdd8ca 0% 100%)';
              return (
                <div className="flex flex-wrap items-center gap-5">
                  <div
                    className="relative h-24 w-24 shrink-0 rounded-full"
                    style={{ background: gradient }}
                  >
                    <div className="absolute inset-4 flex items-center justify-center rounded-full bg-white text-[10px] font-extrabold text-navy-900">
                      {formatInr(totalMode)}
                    </div>
                  </div>
                  <div className="grid flex-1 grid-cols-2 gap-2 text-xs">
                    {entries.map(([mode, amount], idx) => (
                      <div key={mode} className="flex items-center gap-2 rounded-lg border border-navy-100 bg-white px-2.5 py-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                        />
                        <div>
                          <p className="font-semibold uppercase text-slate-500">{mode}</p>
                          <p className="font-bold text-navy-900">{formatInr(amount)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        <div className="card space-y-4">
          <h3 className="text-lg font-bold text-navy-900">Enquiry Conversion & Course Income</h3>
          <div className="space-y-2.5">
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
                  <div className="h-2.5 overflow-hidden rounded-full bg-navy-50">
                    <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="space-y-2 border-t border-navy-100 pt-3 text-xs">
            <h4 className="text-xs font-semibold text-slate-500 uppercase">Income by Course</h4>
            {byCourse.map((c) => {
              const barPct = c.billed ? Math.round((c.collected / c.billed) * 100) : 0;
              return (
                <div key={c.course} className="space-y-1 rounded-lg bg-navy-50/40 px-3 py-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-navy-900">
                      {COURSE_LABEL[c.course] || c.course} ({c.learners})
                    </span>
                    <span>
                      <strong className="text-emerald-700">{formatInr(c.collected)}</strong>
                      {c.dues > 0 && <span className="ml-2 text-amber-700">· Due {formatInr(c.dues)}</span>}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-navy-100">
                    <div
                      className="h-full rounded-full bg-[#3f5e4d] transition-all"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-3">
          <h3 className="text-lg font-bold text-navy-900">Instructor Payouts (Hours Taught)</h3>
          <ul className="space-y-2.5">
            {instructorStats.map((i) => (
              <li
                key={i._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50/30 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-bold text-navy-900">
                    {i.name}{' '}
                    {i.gender === 'female' && (
                      <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                        Woman Inst.
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    {i.hoursTaught} hrs taught × {formatInr(i.hourlyRate)}/hr · {i.completed} done ·{' '}
                    {i.avgRating ? `★ ${i.avgRating}/5` : 'Unrated'}
                  </p>
                </div>
                <span className="rounded-full bg-navy-100 px-3 py-1 text-xs font-extrabold text-navy-900">
                  {formatInr(i.payout)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card space-y-3">
          <h3 className="text-lg font-bold text-navy-900">Vehicle Running Costs</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {vehicleStats.map((v) => (
              <li key={v._id} className="rounded-xl border border-navy-100 bg-navy-50/30 px-3.5 py-2.5 text-xs">
                <p className="font-bold text-navy-900">{v.name}</p>
                <p className="text-slate-500">
                  {v.registrationNo} · {v.completed} done
                  {v.breakdownCount > 0 && ` · ${v.breakdownCount} breakdown${v.breakdownCount > 1 ? 's' : ''}`}
                </p>
                <p className="mt-1 font-extrabold text-amber-700">Cost: {formatInr(v.runningCost)}</p>
              </li>
            ))}
          </ul>

          <form onSubmit={addExpense} className="no-print grid gap-2 border-t border-navy-100 pt-3 sm:grid-cols-[1.2fr_0.9fr_0.8fr_auto]">
            <select
              className="input !p-2 text-xs"
              value={expForm.vehicleId}
              onChange={(e) => setExpForm({ ...expForm, vehicleId: e.target.value })}
            >
              {vehicleStats.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.name}
                </option>
              ))}
            </select>
            <select
              className="input !p-2 text-xs"
              value={expForm.category}
              onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
            >
              <option value="fuel">Fuel</option>
              <option value="service">Service</option>
              <option value="repair">Repair</option>
              <option value="insurance">Insurance</option>
            </select>
            <input
              required
              type="number"
              min="1"
              placeholder="₹ Amount"
              className="input !p-2 text-xs"
              value={expForm.amount}
              onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
            />
            <button disabled={expBusy} className="btn !px-3 !py-2 text-xs">
              + Add
            </button>
          </form>

          {recentExpenses.length > 0 && (
            <div className="space-y-1 text-xs">
              {recentExpenses.slice(0, 4).map((e) => (
                <div key={e._id} className="flex items-center justify-between rounded-lg bg-navy-50/40 px-3 py-1.5">
                  <span className="text-slate-600">
                    {e.vehicle?.name} · <strong className="capitalize">{e.category}</strong>
                    {e.note ? ` (${e.note})` : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-navy-900">{formatInr(e.amount)}</span>
                    <button
                      type="button"
                      onClick={() => deleteExpense(e._id)}
                      className="no-print cursor-pointer text-red-500 hover:text-red-700"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-3">
          <h3 className="text-lg font-bold text-navy-900">Who Still Owes Us ({pendingDues.length})</h3>
          {pendingDues.length === 0 ? (
            <p className="py-6 text-center text-sm text-emerald-700">All fees are fully collected!</p>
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
            <p className="py-6 text-center text-sm text-slate-500">No payments in this period.</p>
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
                      <span className="uppercase">{p.method}</span> · GST {formatInr(p.gstAmount)}
                      {p.govtFeeAmount > 0 && ` · Govt ${formatInr(p.govtFeeAmount)}`}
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

      <GstBillModal bill={bill} onClose={() => setBill(null)} />
    </div>
  );
}
