import Enquiry from '../models/Enquiry.js';
import Learner from '../models/Learner.js';
import Lesson from '../models/Lesson.js';
import Payment from '../models/Payment.js';
import Vehicle from '../models/Vehicle.js';
import VehicleExpense from '../models/VehicleExpense.js';
import User from '../models/User.js';
import { httpError } from '../utils/bookingRules.js';
import { DAY_MS, round2 } from '../utils/licenceDates.js';

function periodStartDate(period) {
  const now = new Date();
  if (period === 'today') {
    const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
    const d = new Date(istMs);
    const utcMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    return new Date(utcMidnight - 5.5 * 60 * 60 * 1000);
  }
  if (period === 'week') return new Date(now.getTime() - 7 * DAY_MS);
  if (period === 'month') return new Date(now.getTime() - 30 * DAY_MS);
  return null;
}

export async function getOwnerOverview(req, res) {
  const period = ['today', 'week', 'month', 'all'].includes(req.query.period)
    ? req.query.period
    : 'all';
  const since = periodStartDate(period);
  const dateFilter = (field) => (since ? { [field]: { $gte: since } } : {});

  const [enquiries, learners, lessons, allPayments, periodPayments, vehicles, instructors, expenses] =
    await Promise.all([
      Enquiry.find(dateFilter('createdAt')),
      Learner.find(),
      Lesson.find(dateFilter('startAt'))
        .populate('instructor', 'name hourlyRate')
        .populate('vehicle', 'name registrationNo type'),
      Payment.find().populate('learner', 'name course').sort('-paidAt'),
      Payment.find(dateFilter('paidAt')).populate('learner', 'name course').sort('-paidAt'),
      Vehicle.find(),
      User.find({ role: 'instructor' }).select('name email gender hourlyRate'),
      VehicleExpense.find(dateFilter('spentAt')).populate('vehicle', 'name registrationNo type').sort('-spentAt'),
    ]);

  // 1. Conversion funnel
  const funnel = {
    total: enquiries.length,
    new: enquiries.filter((e) => e.status === 'new').length,
    trial: enquiries.filter((e) => e.status === 'trial').length,
    enrolled: enquiries.filter((e) => e.status === 'enrolled').length,
    lost: enquiries.filter((e) => e.status === 'lost').length,
  };
  funnel.conversionRate = funnel.total ? round2((funnel.enrolled / funnel.total) * 100) : 0;

  // 2. Income, GST, Govt pass-through fees & Dues
  const totalBilled = round2(learners.reduce((s, l) => s + (l.fee || 0), 0));
  const totalPaidLearners = round2(
    learners.reduce((s, l) => s + (l.amountPaid ?? (l.feePaid ? l.fee || 0 : 0)), 0)
  );
  const totalDues = Math.max(0, round2(totalBilled - totalPaidLearners));

  const periodCollected = round2(periodPayments.reduce((s, p) => s + (p.totalAmount || 0), 0));
  const periodGovtFees = round2(periodPayments.reduce((s, p) => s + (p.govtFeeAmount || 0), 0));
  const periodBase = round2(periodPayments.reduce((s, p) => s + (p.baseAmount || 0), 0));
  const periodGst = round2(periodPayments.reduce((s, p) => s + (p.gstAmount || 0), 0));

  const allCollected = Math.max(
    round2(allPayments.reduce((s, p) => s + (p.totalAmount || 0), 0)),
    totalPaidLearners
  );

  // 3. Payment mode breakdown
  const byMethod = { upi: 0, cash: 0, card: 0, bank: 0 };
  for (const p of periodPayments) {
    byMethod[p.method] = round2((byMethod[p.method] || 0) + (p.totalAmount || 0));
  }

  // 4. Income source category breakdown
  const byCategory = { course_fee: 0, extra_lesson: 0, licence_service: 0, refresher: 0 };
  for (const p of periodPayments) {
    const key = p.category || 'course_fee';
    byCategory[key] = round2((byCategory[key] || 0) + (p.totalAmount || 0));
  }

  // 5. Course revenue breakdown
  const byCourseMap = {};
  for (const l of learners) {
    const c = l.course || 'other';
    if (!byCourseMap[c]) {
      byCourseMap[c] = { course: c, learners: 0, billed: 0, collected: 0, dues: 0 };
    }
    const paid = l.amountPaid ?? (l.feePaid ? l.fee || 0 : 0);
    byCourseMap[c].learners += 1;
    byCourseMap[c].billed = round2(byCourseMap[c].billed + (l.fee || 0));
    byCourseMap[c].collected = round2(byCourseMap[c].collected + paid);
    byCourseMap[c].dues = round2(Math.max(0, byCourseMap[c].billed - byCourseMap[c].collected));
  }

  // 6. Pending dues list
  const pendingDues = learners
    .map((l) => {
      const paid = round2(l.amountPaid ?? (l.feePaid ? l.fee || 0 : 0));
      const due = Math.max(0, round2((l.fee || 0) - paid));
      return {
        _id: l._id,
        name: l.name,
        phone: l.phone,
        course: l.course,
        fee: l.fee || 0,
        amountPaid: paid,
        due,
      };
    })
    .filter((l) => l.due > 0)
    .sort((a, b) => b.due - a.due);

  // 7. First-try pass rate
  const testedLearners = learners.filter((l) => l.mockTestPassed || l.mockTestScore !== undefined);
  const firstTryPassed = learners.filter((l) => l.passedOnFirstTry).length;
  const passRateFirstTry = testedLearners.length
    ? round2((firstTryPassed / testedLearners.length) * 100)
    : 0;

  // 8. Instructor performance & Payout (hours taught × hourly rate)
  const instructorStats = instructors.map((inst) => {
    const assigned = lessons.filter((l) => String(l.instructor?._id) === String(inst._id));
    const completedLessons = assigned.filter((l) => l.status === 'completed');
    const minutesTaught = completedLessons.reduce((sum, l) => sum + (l.durationMinutes || 0), 0);
    const hoursTaught = round2(minutesTaught / 60);
    const hourlyRate = inst.hourlyRate || 300;
    const payout = round2(hoursTaught * hourlyRate);

    const rated = assigned.filter((l) => l.skills && Object.values(l.skills).some((v) => v > 0));
    let avgRating = null;
    if (rated.length > 0) {
      const sum = rated.reduce((acc, l) => {
        const vals = Object.values(l.skills || {}).filter((v) => typeof v === 'number');
        return acc + (vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0);
      }, 0);
      avgRating = round2(sum / rated.length);
    }
    return {
      _id: inst._id,
      name: inst.name,
      gender: inst.gender,
      hourlyRate,
      hoursTaught,
      payout,
      booked: assigned.filter((l) => l.status === 'booked').length,
      completed: completedLessons.length,
      cancelled: assigned.filter((l) => l.status === 'cancelled').length,
      avgRating,
    };
  });

  // 9. Vehicle utilization & running costs
  const totalExpenses = round2(expenses.reduce((s, e) => s + (e.amount || 0), 0));
  const vehicleStats = vehicles.map((v) => {
    const used = lessons.filter((l) => String(l.vehicle?._id) === String(v._id));
    const cost = round2(
      expenses
        .filter((e) => String(e.vehicle?._id || e.vehicle) === String(v._id))
        .reduce((s, e) => s + (e.amount || 0), 0)
    );
    return {
      _id: v._id,
      name: v.name,
      registrationNo: v.registrationNo,
      type: v.type,
      active: v.active,
      booked: used.filter((l) => l.status === 'booked').length,
      completed: used.filter((l) => l.status === 'completed').length,
      runningCost: cost,
    };
  });

  const totalPayout = round2(instructorStats.reduce((s, i) => s + i.payout, 0));

  res.json({
    period,
    revenue: {
      totalBilled,
      totalCollected: period === 'all' ? allCollected : periodCollected,
      allTimeCollected: allCollected,
      totalDues,
      baseCollected: periodBase,
      gstCollected: periodGst,
      govtFeesCollected: periodGovtFees,
      totalExpenses,
      totalPayout,
      netEstimate: round2(periodCollected - periodGovtFees - totalExpenses - totalPayout),
      collectionRate: totalBilled ? round2((allCollected / totalBilled) * 100) : 0,
      invoiceCount: periodPayments.length,
    },
    funnel,
    firstTry: {
      tested: testedLearners.length,
      passed: firstTryPassed,
      rate: passRateFirstTry,
    },
    byMethod,
    byCategory,
    byCourse: Object.values(byCourseMap),
    pendingDues,
    recentPayments: periodPayments.slice(0, 10),
    recentExpenses: expenses.slice(0, 10),
    instructorStats,
    vehicleStats,
    lessonSummary: {
      total: lessons.length,
      booked: lessons.filter((l) => l.status === 'booked').length,
      completed: lessons.filter((l) => l.status === 'completed').length,
      cancelled: lessons.filter((l) => l.status === 'cancelled').length,
      lateCancelled: lessons.filter((l) => l.countedOnCancel).length,
    },
  });
}

export async function addVehicleExpense(req, res) {
  const { vehicleId, category = 'fuel', amount, note, spentAt } = req.body ?? {};
  const numericAmount = round2(Number(amount));
  if (!vehicleId || !Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw httpError(400, 'vehicleId and positive amount are required');
  }
  const expense = await VehicleExpense.create({
    vehicle: vehicleId,
    category,
    amount: numericAmount,
    note: note?.trim() || undefined,
    spentAt: spentAt ? new Date(spentAt) : new Date(),
    recordedBy: req.user._id,
  });
  const populated = await VehicleExpense.findById(expense._id).populate(
    'vehicle',
    'name registrationNo type'
  );
  res.status(201).json(populated);
}

export async function deleteVehicleExpense(req, res) {
  const deleted = await VehicleExpense.findByIdAndDelete(req.params.id);
  if (!deleted) throw httpError(404, 'Expense not found');
  res.json({ deleted: true, id: req.params.id });
}
