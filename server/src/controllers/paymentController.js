import mongoose from 'mongoose';
import Payment from '../models/Payment.js';
import Learner from '../models/Learner.js';
import { httpError } from '../utils/bookingRules.js';
import { computeGstBreakdown, round2 } from '../utils/licenceDates.js';

const STAFF_ROLES = ['owner', 'office'];
const isStaff = (user) => STAFF_ROLES.includes(user.role);

async function nextInvoiceNo(session) {
  const year = new Date().getFullYear();
  const count = await Payment.countDocuments().session(session);
  return `FG-${year}-${String(count + 1).padStart(4, '0')}`;
}

export async function listPayments(req, res) {
  const filter = {};
  if (req.user.role === 'learner') {
    const learner = await Learner.findOne({ user: req.user._id });
    if (!learner) return res.json([]);
    filter.learner = learner._id;
  } else if (isStaff(req.user)) {
    if (req.query.learnerId) filter.learner = req.query.learnerId;
  } else {
    throw httpError(403, 'Forbidden: instructors cannot access payments');
  }

  const payments = await Payment.find(filter)
    .populate('learner', 'name phone course fee amountPaid feePaid pickupAddress')
    .populate('recordedBy', 'name role')
    .sort('-paidAt');
  res.json(payments);
}

export async function recordPayment(req, res) {
  const { learnerId, amount, method = 'upi', reference, note } = req.body ?? {};
  const numericAmount = round2(Number(amount));

  if (!learnerId) throw httpError(400, 'learnerId is required');
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw httpError(400, 'Payment amount must be greater than 0');
  }
  if (!['upi', 'cash', 'card', 'bank'].includes(method)) {
    throw httpError(400, 'Invalid payment method');
  }

  const session = await mongoose.startSession();
  let createdId;

  try {
    await session.withTransaction(async () => {
      const learner = await Learner.findById(learnerId).session(session);
      if (!learner) throw httpError(404, 'Learner not found');

      const alreadyPaid = round2(learner.amountPaid ?? (learner.feePaid ? learner.fee || 0 : 0));
      const balance = round2((learner.fee || 0) - alreadyPaid);
      if (balance <= 0) {
        throw httpError(400, 'This learner has already paid the full fee');
      }
      if (numericAmount > balance) {
        throw httpError(400, `Payment exceeds remaining due (₹${balance.toLocaleString('en-IN')})`);
      }

      const invoiceNo = await nextInvoiceNo(session);
      const gst = computeGstBreakdown(numericAmount, 18);

      const [payment] = await Payment.create(
        [
          {
            invoiceNo,
            learner: learner._id,
            recordedBy: req.user._id,
            ...gst,
            method,
            reference: reference?.trim() || undefined,
            note: note?.trim() || undefined,
            paidAt: new Date(),
          },
        ],
        { session }
      );

      const nextPaid = round2(alreadyPaid + numericAmount);
      learner.amountPaid = nextPaid;
      learner.feePaid = nextPaid >= (learner.fee || 0);
      await learner.save({ session });
      createdId = payment._id;
    });
  } finally {
    await session.endSession();
  }

  const populated = await Payment.findById(createdId)
    .populate('learner', 'name phone email course fee amountPaid feePaid pickupAddress')
    .populate('recordedBy', 'name role');
  res.status(201).json(populated);
}

export async function getPaymentBill(req, res) {
  const payment = await Payment.findById(req.params.id)
    .populate('learner', 'name phone email course fee amountPaid feePaid pickupAddress user')
    .populate('recordedBy', 'name role');
  if (!payment) throw httpError(404, 'Invoice not found');

  if (req.user.role === 'learner') {
    if (!payment.learner?.user || String(payment.learner.user) !== String(req.user._id)) {
      throw httpError(403, 'You can only view your own GST bills');
    }
  } else if (!isStaff(req.user)) {
    throw httpError(403, 'Forbidden');
  }

  const learnerPayments = await Payment.find({ learner: payment.learner._id })
    .select('invoiceNo totalAmount method paidAt')
    .sort('paidAt');

  const paidSoFar = round2(payment.learner.amountPaid || 0);
  const balanceAfter = Math.max(0, round2((payment.learner.fee || 0) - paidSoFar));

  res.json({
    payment,
    seller: {
      name: 'FirstGear Driving School Pvt. Ltd.',
      address: 'FC Road, Shivajinagar, Pune, Maharashtra 411004',
      gstin: '27AABCF1234K1Z5 (Demo GSTIN)',
      phone: '+91 20 2553 0000',
    },
    summary: {
      courseFee: payment.learner.fee || 0,
      paidSoFar,
      balanceDue: balanceAfter,
    },
    history: learnerPayments,
  });
}
