import Enquiry from '../models/Enquiry.js';
import Learner from '../models/Learner.js';
import Lesson from '../models/Lesson.js';
import Payment from '../models/Payment.js';
import Vehicle from '../models/Vehicle.js';
import User from '../models/User.js';
import { round2 } from '../utils/licenceDates.js';

export async function getOwnerOverview(req, res) {
  const [enquiries, learners, lessons, payments, vehicles, instructors] = await Promise.all([
    Enquiry.find(),
    Learner.find(),
    Lesson.find().populate('instructor', 'name').populate('vehicle', 'name registrationNo type'),
    Payment.find().populate('learner', 'name course').sort('-paidAt'),
    Vehicle.find(),
    User.find({ role: 'instructor' }).select('name email gender'),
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

  // 2. Income, GST & Dues
  const totalBilled = round2(learners.reduce((s, l) => s + (l.fee || 0), 0));
  const totalCollectedFromPayments = round2(payments.reduce((s, p) => s + (p.totalAmount || 0), 0));
  const totalPaidLearners = round2(
    learners.reduce((s, l) => s + (l.amountPaid ?? (l.feePaid ? l.fee || 0 : 0)), 0)
  );
  const totalCollected = Math.max(totalCollectedFromPayments, totalPaidLearners);
  const totalDues = Math.max(0, round2(totalBilled - totalCollected));
  const baseCollected = round2(payments.reduce((s, p) => s + (p.baseAmount || 0), 0));
  const gstCollected = round2(payments.reduce((s, p) => s + (p.gstAmount || 0), 0));

  // 3. Payment mode breakdown
  const byMethod = { upi: 0, cash: 0, card: 0, bank: 0 };
  for (const p of payments) {
    byMethod[p.method] = round2((byMethod[p.method] || 0) + (p.totalAmount || 0));
  }

  // 4. Course revenue breakdown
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

  // 5. Pending dues list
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

  // 6. Instructor performance (completed lessons & avg skill score)
  const instructorStats = instructors.map((inst) => {
    const assigned = lessons.filter((l) => String(l.instructor?._id) === String(inst._id));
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
      booked: assigned.filter((l) => l.status === 'booked').length,
      completed: assigned.filter((l) => l.status === 'completed').length,
      cancelled: assigned.filter((l) => l.status === 'cancelled').length,
      avgRating,
    };
  });

  // 7. Vehicle utilization
  const vehicleStats = vehicles.map((v) => {
    const used = lessons.filter((l) => String(l.vehicle?._id) === String(v._id));
    return {
      _id: v._id,
      name: v.name,
      registrationNo: v.registrationNo,
      type: v.type,
      active: v.active,
      booked: used.filter((l) => l.status === 'booked').length,
      completed: used.filter((l) => l.status === 'completed').length,
    };
  });

  const lessonSummary = {
    total: lessons.length,
    booked: lessons.filter((l) => l.status === 'booked').length,
    completed: lessons.filter((l) => l.status === 'completed').length,
    cancelled: lessons.filter((l) => l.status === 'cancelled').length,
    lateCancelled: lessons.filter((l) => l.countedOnCancel).length,
  };

  res.json({
    revenue: {
      totalBilled,
      totalCollected,
      totalDues,
      baseCollected,
      gstCollected,
      collectionRate: totalBilled ? round2((totalCollected / totalBilled) * 100) : 0,
      invoiceCount: payments.length,
    },
    funnel,
    byMethod,
    byCourse: Object.values(byCourseMap),
    pendingDues,
    recentPayments: payments.slice(0, 8),
    instructorStats,
    vehicleStats,
    lessonSummary,
  });
}
