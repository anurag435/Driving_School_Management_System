import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Payment from '../models/Payment.js';
import Learner from '../models/Learner.js';
import { httpError } from '../utils/bookingRules.js';
import { computeGstBreakdown, round2 } from '../utils/licenceDates.js';

const STAFF_ROLES = ['owner', 'office'];
const isStaff = (user) => STAFF_ROLES.includes(user.role);
const VALID_CATEGORIES = ['course_fee', 'extra_lesson', 'licence_service', 'refresher'];

async function nextInvoiceNo(session) {
  const year = new Date().getFullYear();
  const count = await Payment.countDocuments().session(session);
  return `FG-${year}-${String(count + 1).padStart(4, '0')}`;
}

function defaultCategoryForLearner(learner) {
  if (learner.course === 'refresher') return 'refresher';
  return 'course_fee';
}

function computeGovtPortion(learner, amount, requestedGovtFee) {
  if (requestedGovtFee !== undefined && requestedGovtFee !== '') {
    return Math.min(amount, Math.max(0, round2(Number(requestedGovtFee) || 0)));
  }
  // Automatically split pass-through Govt RTO fee for Car + Licence if not yet accounted
  if ((learner.govtFee || 0) > 0 && (learner.amountPaid || 0) === 0 && amount >= learner.govtFee) {
    return learner.govtFee;
  }
  return 0;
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
    .populate('learner', 'name phone course fee govtFee amountPaid feePaid pickupAddress')
    .populate('recordedBy', 'name role')
    .sort('-paidAt');
  res.json(payments);
}

export async function recordPayment(req, res) {
  const {
    learnerId,
    amount,
    method = 'upi',
    category,
    govtFeeAmount,
    reference,
    note,
  } = req.body ?? {};
  const numericAmount = round2(Number(amount));

  if (!learnerId) throw httpError(400, 'learnerId is required');
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw httpError(400, 'Payment amount must be greater than 0');
  }
  if (!['upi', 'cash', 'card', 'bank'].includes(method)) {
    throw httpError(400, 'Invalid payment method');
  }
  const chosenCategory = VALID_CATEGORIES.includes(category) ? category : null;

  const session = await mongoose.startSession();
  let createdId;

  try {
    await session.withTransaction(async () => {
      const learner = await Learner.findById(learnerId).session(session);
      if (!learner) throw httpError(404, 'Learner not found');

      const alreadyPaid = round2(learner.amountPaid ?? (learner.feePaid ? learner.fee || 0 : 0));
      const balance = round2((learner.fee || 0) - alreadyPaid);
      const isCoursePayment = (chosenCategory || defaultCategoryForLearner(learner)) === 'course_fee';

      if (isCoursePayment && balance <= 0) {
        throw httpError(400, 'This learner has already paid the full course fee');
      }
      if (isCoursePayment && numericAmount > balance) {
        throw httpError(400, `Payment exceeds remaining due (₹${balance.toLocaleString('en-IN')})`);
      }

      const invoiceNo = await nextInvoiceNo(session);
      const govtPortion = computeGovtPortion(learner, numericAmount, govtFeeAmount);
      const gst = computeGstBreakdown(numericAmount, 18, govtPortion);

      const [payment] = await Payment.create(
        [
          {
            invoiceNo,
            learner: learner._id,
            recordedBy: req.user._id,
            category: chosenCategory || defaultCategoryForLearner(learner),
            ...gst,
            method,
            reference: reference?.trim() || undefined,
            note: note?.trim() || undefined,
            paidAt: new Date(),
          },
        ],
        { session }
      );

      if (isCoursePayment || chosenCategory === 'refresher') {
        const nextPaid = round2(alreadyPaid + numericAmount);
        learner.amountPaid = nextPaid;
        learner.feePaid = nextPaid >= (learner.fee || 0);
        await learner.save({ session });
      }
      createdId = payment._id;
    });
  } finally {
    await session.endSession();
  }

  const populated = await Payment.findById(createdId)
    .populate('learner', 'name phone email course fee govtFee amountPaid feePaid pickupAddress')
    .populate('recordedBy', 'name role');
  res.status(201).json(populated);
}

// Simulated Razorpay-style Checkout Order (sandbox for localhost demo)
// Swap with official Razorpay SDK `razorpay.orders.create(...)` for live production payments.
export async function createGatewayOrder(req, res) {
  const { learnerId, amount } = req.body ?? {};
  let learner;
  if (req.user.role === 'learner') {
    learner = await Learner.findOne({ user: req.user._id });
  } else if (isStaff(req.user)) {
    learner = await Learner.findById(learnerId);
  } else {
    throw httpError(403, 'Forbidden');
  }
  if (!learner) throw httpError(404, 'Learner profile not found');

  const alreadyPaid = round2(learner.amountPaid ?? 0);
  const balance = Math.max(0, round2((learner.fee || 0) - alreadyPaid));
  if (balance <= 0) throw httpError(400, 'No balance due on this account');

  const payAmount = amount ? round2(Number(amount)) : balance;
  if (!Number.isFinite(payAmount) || payAmount <= 0 || payAmount > balance) {
    throw httpError(400, `Enter an amount between ₹1 and ₹${balance.toLocaleString('en-IN')}`);
  }

  const orderId = `order_FG_${crypto.randomBytes(6).toString('hex')}`;
  const govtPortion = computeGovtPortion(learner, payAmount);
  const gst = computeGstBreakdown(payAmount, 18, govtPortion);

  res.status(201).json({
    orderId,
    amount: payAmount,
    currency: 'INR',
    sandbox: true,
    learner: { id: learner._id, name: learner.name, email: learner.email, phone: learner.phone },
    breakdown: gst,
    balanceAfter: round2(balance - payAmount),
  });
}

export async function verifyGatewayPayment(req, res) {
  const { orderId, learnerId, amount, method = 'upi', reference } = req.body ?? {};
  if (!orderId || !String(orderId).startsWith('order_FG_')) {
    throw httpError(400, 'Invalid gateway order ID');
  }

  let targetLearnerId = learnerId;
  if (req.user.role === 'learner') {
    const self = await Learner.findOne({ user: req.user._id });
    if (!self) throw httpError(404, 'No learner profile linked');
    targetLearnerId = self._id;
  }

  const numericAmount = round2(Number(amount));
  const gatewayPaymentId = `pay_FG_${crypto.randomBytes(6).toString('hex')}`;

  const session = await mongoose.startSession();
  let createdId;
  try {
    await session.withTransaction(async () => {
      const learner = await Learner.findById(targetLearnerId).session(session);
      if (!learner) throw httpError(404, 'Learner not found');

      const alreadyPaid = round2(learner.amountPaid ?? 0);
      const balance = round2((learner.fee || 0) - alreadyPaid);
      if (balance <= 0) throw httpError(400, 'Balance already cleared');
      if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > balance) {
        throw httpError(400, `Payment must be between ₹1 and ₹${balance.toLocaleString('en-IN')}`);
      }

      const invoiceNo = await nextInvoiceNo(session);
      const govtPortion = computeGovtPortion(learner, numericAmount);
      const gst = computeGstBreakdown(numericAmount, 18, govtPortion);

      const [payment] = await Payment.create(
        [
          {
            invoiceNo,
            learner: learner._id,
            recordedBy: req.user._id,
            category: defaultCategoryForLearner(learner),
            ...gst,
            method: ['upi', 'card', 'bank', 'cash'].includes(method) ? method : 'upi',
            reference: reference?.trim() || gatewayPaymentId,
            gatewayOrderId: orderId,
            gatewayPaymentId,
            note: 'Paid online via FirstGear Checkout (Sandbox)',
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
    .populate('learner', 'name phone email course fee govtFee amountPaid feePaid pickupAddress')
    .populate('recordedBy', 'name role');
  res.status(201).json({ verified: true, gatewayPaymentId, payment: populated });
}

export async function getPaymentBill(req, res) {
  const payment = await Payment.findById(req.params.id)
    .populate('learner', 'name phone email course fee govtFee amountPaid feePaid pickupAddress user')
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
    .select('invoiceNo category totalAmount govtFeeAmount method paidAt')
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
      govtFee: payment.learner.govtFee || 0,
      paidSoFar,
      balanceDue: balanceAfter,
    },
    history: learnerPayments,
  });
}
