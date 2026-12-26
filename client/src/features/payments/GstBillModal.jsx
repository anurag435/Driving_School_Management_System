import { PrinterIcon } from '../../components/Icons';

const formatInr = (n) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const CATEGORY_LABEL = {
  course_fee: 'Course Fee',
  extra_lesson: 'Extra Lesson',
  licence_service: 'Licence Service',
  refresher: 'Refresher (1 hr)',
};

export default function GstBillModal({ bill, onClose }) {
  if (!bill) return null;
  const { payment, seller, summary, history } = bill;
  const govtAmt = payment.govtFeeAmount || 0;

  const printBill = () => {
    document.body.classList.add('printing-bill');
    const cleanup = () => {
      document.body.classList.remove('printing-bill');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  };

  return (
    <div className="print-bill-overlay fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
      <div className="print-bill-sheet animate-toast-in max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-navy-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between border-b border-navy-100 pb-4">
          <div>
            <p className="font-display text-2xl font-bold text-navy-900">
              First<span className="italic text-amber-600">Gear</span> · Tax Invoice
            </p>
            <p className="text-xs text-slate-500">{seller.address}</p>
            <p className="text-xs font-medium text-slate-600">GSTIN: {seller.gstin}</p>
          </div>
          <div className="text-right">
            <p className="rounded-lg bg-navy-50 px-3 py-1 text-xs font-bold text-navy-900">
              {payment.invoiceNo}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {new Date(payment.paidAt).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
            <p className="mt-0.5 text-[11px] font-semibold text-amber-700">
              {CATEGORY_LABEL[payment.category] || 'Course Fee'}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-navy-100 bg-navy-50/40 p-3.5 text-sm">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Billed To
            </p>
            <p className="mt-1 font-bold text-navy-900">{payment.learner?.name}</p>
            <p className="text-xs text-slate-600">{payment.learner?.phone}</p>
            <p className="text-xs text-slate-600">{payment.learner?.pickupAddress || 'Pune'}</p>
            <p className="mt-1 text-xs font-semibold capitalize text-navy-700">
              Course: {payment.learner?.course}
            </p>
          </div>
          <div className="rounded-xl border border-navy-100 bg-navy-50/40 p-3.5 text-sm">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Payment Info
            </p>
            <p className="mt-1 text-xs text-slate-700">
              Method: <strong className="uppercase">{payment.method}</strong>
            </p>
            {payment.reference && <p className="text-xs text-slate-700">Ref: {payment.reference}</p>}
            {payment.gatewayPaymentId && (
              <p className="text-xs text-emerald-700">Gateway ID: {payment.gatewayPaymentId}</p>
            )}
            {payment.note && <p className="text-xs text-slate-600">Note: {payment.note}</p>}
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-xl border border-navy-100">
          <table className="w-full text-sm">
            <thead className="bg-navy-50 text-left text-xs font-semibold text-navy-800 uppercase">
              <tr>
                <th className="px-4 py-2.5">Description</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-50 text-slate-700">
              <tr>
                <td className="px-4 py-2.5">School Training Fee (Taxable Value)</td>
                <td className="px-4 py-2.5 text-right">{formatInr(payment.baseAmount)}</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5">CGST @ {payment.gstRate / 2}%</td>
                <td className="px-4 py-2.5 text-right">{formatInr(payment.cgstAmount)}</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5">SGST @ {payment.gstRate / 2}%</td>
                <td className="px-4 py-2.5 text-right">{formatInr(payment.sgstAmount)}</td>
              </tr>
              {govtAmt > 0 && (
                <tr className="bg-amber-50/50 text-amber-900">
                  <td className="px-4 py-2.5 font-medium">
                    Government RTO Licence Fee (Pass-through · 0% GST)
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold">{formatInr(govtAmt)}</td>
                </tr>
              )}
              <tr className="bg-navy-50/70 font-bold text-navy-900">
                <td className="px-4 py-3">Total Paid</td>
                <td className="px-4 py-3 text-right">{formatInr(payment.totalAmount)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 grid gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs sm:grid-cols-3">
          <div>
            <p className="text-slate-600">Total Package Fee</p>
            <p className="text-sm font-bold text-navy-900">{formatInr(summary.courseFee)}</p>
            {summary.govtFee > 0 && (
              <p className="text-[10px] text-amber-800">
                incl. {formatInr(summary.govtFee)} Govt. RTO fee
              </p>
            )}
          </div>
          <div>
            <p className="text-slate-600">Total Paid So Far</p>
            <p className="text-sm font-bold text-emerald-700">{formatInr(summary.paidSoFar)}</p>
          </div>
          <div>
            <p className="text-slate-600">Remaining Due</p>
            <p className="text-sm font-bold text-amber-800">{formatInr(summary.balanceDue)}</p>
          </div>
        </div>

        {history.length > 1 && (
          <div className="mt-4">
            <p className="mb-1.5 text-xs font-semibold text-slate-500 uppercase">
              Instalment History
            </p>
            <div className="space-y-1 text-xs text-slate-600">
              {history.map((h) => (
                <div key={h._id} className="flex justify-between rounded-lg bg-navy-50/40 px-3 py-1.5">
                  <span>
                    {h.invoiceNo} · {new Date(h.paidAt).toLocaleDateString('en-IN')} ·{' '}
                    <span className="uppercase">{h.method}</span>
                    {h.govtFeeAmount > 0 && ` (incl. ₹${h.govtFeeAmount} Govt.)`}
                  </span>
                  <span className="font-semibold text-navy-900">{formatInr(h.totalAmount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="no-print mt-5 flex justify-end gap-2 border-t border-navy-100 pt-4">
          <button onClick={onClose} className="btn-outline !py-2 text-sm">
            Close
          </button>
          <button
            onClick={printBill}
            className="btn inline-flex items-center gap-1.5 !py-2 text-sm"
          >
            <PrinterIcon className="h-4 w-4" /> Print GST Bill
          </button>
        </div>
      </div>
    </div>
  );
}
