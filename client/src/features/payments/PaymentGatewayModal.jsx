import { useState } from 'react';
import api from '../../api/axios';
import { ShieldIcon } from '../../components/Icons';

const formatInr = (n) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Sandbox Razorpay-style Checkout modal (no real money or keys needed on localhost).
export default function PaymentGatewayModal({ learner, onClose, onPaid }) {
  const balance = Math.max(0, Number(learner?.balanceDue ?? ((learner?.fee || 0) - (learner?.amountPaid || 0))));
  const half = Math.ceil(balance / 2);

  const [amount, setAmount] = useState(String(balance));
  const [method, setMethod] = useState('upi');
  const [upiId, setUpiId] = useState('learner@okaxis');
  const [step, setStep] = useState('select'); // 'select' | 'processing'
  const [error, setError] = useState('');

  if (!learner) return null;

  const numericAmount = Math.max(0, Number(amount) || 0);
  const govtPortion =
    (learner.govtFee || 0) > 0 && (learner.amountPaid || 0) === 0 && numericAmount >= learner.govtFee
      ? learner.govtFee
      : 0;
  const schoolPortion = Math.max(0, numericAmount - govtPortion);
  const baseAmt = Math.round((schoolPortion / 1.18) * 100) / 100;
  const gstAmt = Math.round((schoolPortion - baseAmt) * 100) / 100;

  const pay = async (e) => {
    e.preventDefault();
    setError('');
    if (numericAmount <= 0 || numericAmount > balance) {
      return setError(`Enter an amount between ₹1 and ${formatInr(balance)}`);
    }
    setStep('processing');
    try {
      const orderRes = await api.post('/payments/gateway/order', {
        learnerId: learner._id,
        amount: numericAmount,
      });

      // Short realistic gateway delay for demo clarity
      await new Promise((r) => setTimeout(r, 900));

      const verifyRes = await api.post('/payments/gateway/verify', {
        orderId: orderRes.data.orderId,
        learnerId: learner._id,
        amount: numericAmount,
        method,
        reference: method === 'upi' ? upiId : `DEMO-${method.toUpperCase()}`,
      });

      onPaid?.(verifyRes.data.payment);
    } catch (err) {
      setError(err.response?.data?.message || 'Payment failed');
      setStep('select');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-xs">
      <div className="animate-toast-in w-full max-w-md overflow-hidden rounded-2xl border border-navy-200 bg-white shadow-2xl">
        {/* Gateway Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-navy-900 to-navy-700 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="font-display flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-sm font-bold text-navy-950">
              FG
            </span>
            <div>
              <p className="text-sm font-bold leading-tight">FirstGear Checkout</p>
              <p className="text-[11px] text-amber-200">Sandbox Test Gateway · 100% Free Demo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={step === 'processing'}
            className="cursor-pointer rounded-lg px-2 py-1 text-white/80 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        {step === 'processing' ? (
          <div className="space-y-3 px-6 py-12 text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-navy-100 border-t-amber-500" />
            <p className="font-bold text-navy-900">Verifying payment...</p>
            <p className="text-xs text-slate-500">Generating GST Tax Invoice & updating your balance.</p>
          </div>
        ) : (
          <form onSubmit={pay} className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50/50 p-3 text-xs">
              <div>
                <p className="text-slate-500">Paying for</p>
                <p className="font-bold text-navy-900">{learner.name}</p>
              </div>
              <div className="text-right">
                <p className="text-slate-500">Remaining Due</p>
                <p className="text-sm font-extrabold text-amber-700">{formatInr(balance)}</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">Amount (₹)</label>
                <div className="flex gap-1.5">
                  {balance > 1 && (
                    <button
                      type="button"
                      onClick={() => setAmount(String(half))}
                      className="cursor-pointer rounded-md border border-navy-200 bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-800 hover:bg-navy-100"
                    >
                      Half ({formatInr(half)})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAmount(String(balance))}
                    className="cursor-pointer rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    Full ({formatInr(balance)})
                  </button>
                </div>
              </div>
              <input
                required
                type="number"
                min="1"
                max={balance}
                step="1"
                className="input !p-2.5 text-base font-bold"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            {/* Live GST + Govt Fee Preview */}
            <div className="space-y-1 rounded-xl border border-navy-100 bg-navy-50/30 p-3 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>School fee (taxable)</span>
                <span>{formatInr(baseAmt)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST @ 18% (CGST 9% + SGST 9%)</span>
                <span>{formatInr(gstAmt)}</span>
              </div>
              {govtPortion > 0 && (
                <div className="flex justify-between font-semibold text-amber-800">
                  <span>Govt. RTO Licence Fee (0% GST)</span>
                  <span>{formatInr(govtPortion)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-navy-100 pt-1 font-bold text-navy-900">
                <span>Total Payable</span>
                <span>{formatInr(numericAmount)}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                ['upi', 'UPI'],
                ['card', 'Card'],
                ['bank', 'NetBank'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMethod(id)}
                  className={`cursor-pointer rounded-lg border py-2 text-xs font-bold transition ${
                    method === id
                      ? 'border-navy-700 bg-navy-700 text-white'
                      : 'border-navy-200 bg-white text-navy-800 hover:bg-navy-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {method === 'upi' && (
              <input
                className="input !p-2.5 text-sm"
                placeholder="Enter UPI ID (e.g. name@okaxis)"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
              />
            )}

            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}

            <button className="btn w-full">Pay {formatInr(numericAmount)} Securely</button>
            <p className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
              <ShieldIcon className="h-3 w-3" /> Demo mode — no real money is deducted. Swap with live Razorpay key in production.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
