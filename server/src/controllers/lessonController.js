import mongoose from 'mongoose';
import User from '../models/User.js';
import Vehicle from '../models/Vehicle.js';
import Learner from '../models/Learner.js';
import Lesson from '../models/Lesson.js';
import Slot from '../models/Slot.js';
import Block from '../models/Block.js';
import Enquiry from '../models/Enquiry.js';
import {
  CANCEL_GRACE_MS,
  DURATION_BY_TYPE,
  SLOT_MINUTES,
  SLOT_MS,
  buildSlotDocs,
  formatTimeIst,
  httpError,
  istDateRange,
  parseAndValidateWindow,
} from '../utils/bookingRules.js';
import { attachLearnerExtras } from '../utils/licenceDates.js';
import { COURSE_LIST, getCourseSpec } from '../utils/courses.js';

const STAFF_ROLES = ['owner', 'office'];
const isStaff = (user) => STAFF_ROLES.includes(user.role);
const SKILL_KEYS = ['steering', 'clutch', 'traffic', 'parking', 'signals'];

function sanitizeSkills(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const out = {};
  let hasAny = false;
  for (const key of SKILL_KEYS) {
    const num = Number(raw[key]);
    if (Number.isInteger(num) && num >= 1 && num <= 5) {
      out[key] = num;
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

const populateLesson = (query) =>
  query
    .populate('learner', 'name phone course lessonsTotal lessonsUsed pickupAddress parentShareToken prefersFemaleInstructor')
    .populate('instructor', 'name email gender')
    .populate('vehicle', 'name type registrationNo transmission')
    .populate('reassignedFrom', 'name registrationNo');

async function resolveLearnerForWrite(user, learnerId) {
  if (user.role === 'learner') {
    const learner = await Learner.findOne({ user: user._id });
    if (!learner) {
      throw httpError(
        404,
        'No enrolled learner profile is linked to your account yet. Please contact the office.'
      );
    }
    return learner;
  }

  if (isStaff(user)) {
    if (!learnerId) throw httpError(400, 'learnerId is required');
    const learner = await Learner.findById(learnerId);
    if (!learner) throw httpError(404, 'Learner not found');
    return learner;
  }

  throw httpError(403, 'Forbidden: only learners or office staff can book lessons');
}

async function ensureInstructorAndVehicle(instructorId, vehicleId) {
  const [instructor, vehicle] = await Promise.all([
    User.findOne({ _id: instructorId, role: 'instructor' }).select('name email'),
    Vehicle.findOne({ _id: vehicleId, active: true }),
  ]);
  if (!instructor) throw httpError(404, 'Instructor not found');
  if (!vehicle) throw httpError(404, 'Active vehicle not found');
  return { instructor, vehicle };
}

function assertCanAccessLesson(user, lesson, learnerProfile) {
  if (isStaff(user)) return;
  if (user.role === 'learner') {
    if (!learnerProfile || String(lesson.learner) !== String(learnerProfile._id)) {
      throw httpError(403, 'You can only manage your own lessons');
    }
    return;
  }
  if (user.role === 'instructor' && String(lesson.instructor) === String(user._id)) {
    return;
  }
  throw httpError(403, 'Forbidden: you do not have access to this lesson');
}

export async function getMeta(req, res) {
  const [instructors, vehicles] = await Promise.all([
    User.find({ role: 'instructor' }).select('name email gender shift').sort('name'),
    Vehicle.find({ active: true }).sort('type name'),
  ]);

  let learner = null;
  let learners = [];

  if (req.user.role === 'learner') {
    const found = await Learner.findOne({ user: req.user._id });
    learner = attachLearnerExtras(found);
  } else if (isStaff(req.user)) {
    const found = await Learner.find().populate('user', 'name email').sort('-createdAt');
    learners = found.map(attachLearnerExtras);
  }

  res.json({
    instructors,
    vehicles,
    learner,
    learners,
    courses: COURSE_LIST,
    rules: {
      openTime: '06:00',
      closeTime: '20:00',
      slotMinutes: SLOT_MINUTES,
      durations: { ...DURATION_BY_TYPE, refresher: 60 },
      cancelGraceHours: 3,
      timezone: 'Asia/Kolkata',
    },
  });
}

export async function getAvailability(req, res) {
  const { date, vehicleType, instructorId, vehicleId, excludeLessonId, durationMinutes: durParam } = req.query;
  const defaultDur = DURATION_BY_TYPE[vehicleType];
  if (!defaultDur) {
    throw httpError(400, 'vehicleType query param must be car or scooter');
  }
  const durationMinutes = [30, 45, 60].includes(Number(durParam)) ? Number(durParam) : defaultDur;

  const { start: dayStart, end: dayEnd } = istDateRange(date);

  const slotFilter = { startAt: { $gte: dayStart, $lt: dayEnd } };
  if (excludeLessonId && mongoose.isValidObjectId(excludeLessonId)) {
    slotFilter.lesson = { $ne: excludeLessonId };
  }

  const resourceOr = [];
  if (instructorId) resourceOr.push({ instructor: instructorId });
  if (vehicleId) resourceOr.push({ vehicle: vehicleId });
  if (resourceOr.length > 0) slotFilter.$or = resourceOr;

  const busySlots = resourceOr.length > 0 ? await Slot.find(slotFilter).select('startAt instructor vehicle block') : [];
  const busyByInstructor = new Set();
  const busyByVehicle = new Set();
  const blockedTimes = new Set();

  for (const s of busySlots) {
    const t = s.startAt.getTime();
    if (instructorId && String(s.instructor) === String(instructorId)) busyByInstructor.add(t);
    if (vehicleId && String(s.vehicle) === String(vehicleId)) busyByVehicle.add(t);
    if (s.block) blockedTimes.add(t);
  }

  const requiredSlots = durationMinutes / SLOT_MINUTES;
  const now = Date.now();
  const slots = [];

  for (
    let t = dayStart.getTime();
    t + durationMinutes * 60 * 1000 <= dayEnd.getTime();
    t += SLOT_MS
  ) {
    let instructorBusy = false;
    let vehicleBusy = false;
    let hasBlock = false;

    for (let i = 0; i < requiredSlots; i++) {
      const checkTime = t + i * SLOT_MS;
      if (busyByInstructor.has(checkTime)) instructorBusy = true;
      if (busyByVehicle.has(checkTime)) vehicleBusy = true;
      if (blockedTimes.has(checkTime)) hasBlock = true;
    }

    const startDate = new Date(t);
    const isPast = t < now;
    let reason = null;
    if (isPast) reason = 'past';
    else if (hasBlock) reason = 'maintenance_or_leave';
    else if (instructorBusy && vehicleBusy) reason = 'instructor_and_vehicle_busy';
    else if (instructorBusy) reason = 'instructor_busy';
    else if (vehicleBusy) reason = 'vehicle_busy';

    slots.push({
      startAt: startDate.toISOString(),
      endAt: new Date(t + durationMinutes * 60 * 1000).toISOString(),
      label: formatTimeIst(startDate),
      available: !reason,
      reason,
    });
  }

  res.json({ date, vehicleType, durationMinutes, slots });
}

export async function listLessons(req, res) {
  const filter = {};

  if (req.user.role === 'learner') {
    const learner = await Learner.findOne({ user: req.user._id });
    if (!learner) return res.json([]);
    filter.learner = learner._id;
  } else if (req.user.role === 'instructor') {
    filter.instructor = req.user._id;
  } else if (isStaff(req.user)) {
    if (req.query.learnerId) filter.learner = req.query.learnerId;
    if (req.query.instructorId) filter.instructor = req.query.instructorId;
    if (req.query.vehicleId) filter.vehicle = req.query.vehicleId;
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) {
    const { start, end } = istDateRange(req.query.date);
    filter.startAt = { $gte: start, $lt: end };
  }

  const lessons = await populateLesson(Lesson.find(filter).sort('startAt'));
  res.json(lessons);
}

export async function bookLesson(req, res) {
  const { learnerId, instructorId, vehicleId, startAt: startAtInput, notes } = req.body ?? {};
  if (!instructorId || !vehicleId || !startAtInput) {
    throw httpError(400, 'instructorId, vehicleId, and startAt are required');
  }

  const learner = await resolveLearnerForWrite(req.user, learnerId);
  const { vehicle } = await ensureInstructorAndVehicle(instructorId, vehicleId);
  const isRefresher =
    req.body?.isRefresher === true || learner.course === 'refresher' || Number(req.body?.durationMinutes) === 60;
  const durationOverride = isRefresher ? 60 : undefined;
  const { startAt, endAt, durationMinutes } = parseAndValidateWindow(
    startAtInput,
    vehicle.type,
    durationOverride
  );

  const session = await mongoose.startSession();
  let createdId;

  try {
    await session.withTransaction(async () => {
      const bookedCount = await Lesson.countDocuments({
        learner: learner._id,
        status: 'booked',
      }).session(session);

      if (learner.lessonsUsed + bookedCount >= learner.lessonsTotal) {
        throw httpError(
          400,
          `No lessons remaining (${learner.lessonsUsed} used, ${bookedCount} booked of ${learner.lessonsTotal})`
        );
      }

      const [lesson] = await Lesson.create(
        [
          {
            learner: learner._id,
            instructor: instructorId,
            vehicle: vehicle._id,
            vehicleType: vehicle.type,
            startAt,
            endAt,
            durationMinutes,
            isRefresher,
            status: 'booked',
            notes: notes?.trim() || undefined,
          },
        ],
        { session }
      );

      const slotDocs = buildSlotDocs({
        lessonId: lesson._id,
        instructorId,
        vehicleId: vehicle._id,
        startAt,
        durationMinutes,
      });

      await Slot.insertMany(slotDocs, { session });
      createdId = lesson._id;
    });
  } catch (err) {
    if (err.code === 11000) {
      throw httpError(
        409,
        'That instructor or vehicle is already booked during this time slot. Please pick another time.'
      );
    }
    throw err;
  } finally {
    await session.endSession();
  }

  const populated = await populateLesson(Lesson.findById(createdId));
  res.status(201).json(populated);
}

export async function moveLesson(req, res) {
  const { startAt: startAtInput, instructorId, vehicleId, notes } = req.body ?? {};
  const learnerProfile =
    req.user.role === 'learner' ? await Learner.findOne({ user: req.user._id }) : null;

  const existing = await Lesson.findById(req.params.id);
  if (!existing) throw httpError(404, 'Lesson not found');
  assertCanAccessLesson(req.user, existing, learnerProfile);
  if (req.user.role === 'instructor') {
    throw httpError(403, 'Instructors cannot reschedule lessons');
  }
  if (existing.status !== 'booked') {
    throw httpError(400, `Cannot move a ${existing.status} lesson`);
  }

  const nextInstructorId = instructorId || existing.instructor;
  const nextVehicleId = vehicleId || existing.vehicle;
  const nextStartInput = startAtInput || existing.startAt;

  const { vehicle } = await ensureInstructorAndVehicle(nextInstructorId, nextVehicleId);
  const keepDuration = existing.isRefresher ? 60 : undefined;
  const { startAt, endAt, durationMinutes } = parseAndValidateWindow(
    nextStartInput,
    vehicle.type,
    keepDuration
  );

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const lesson = await Lesson.findById(req.params.id).session(session);
      if (!lesson || lesson.status !== 'booked') {
        throw httpError(400, 'Lesson is no longer active');
      }

      await Slot.deleteMany({ lesson: lesson._id }, { session });

      lesson.instructor = nextInstructorId;
      lesson.vehicle = vehicle._id;
      lesson.vehicleType = vehicle.type;
      lesson.startAt = startAt;
      lesson.endAt = endAt;
      lesson.durationMinutes = durationMinutes;
      if (notes !== undefined) lesson.notes = notes?.trim() || undefined;
      await lesson.save({ session });

      const newSlots = buildSlotDocs({
        lessonId: lesson._id,
        instructorId: nextInstructorId,
        vehicleId: vehicle._id,
        startAt,
        durationMinutes,
      });
      await Slot.insertMany(newSlots, { session });
    });
  } catch (err) {
    if (err.code === 11000) {
      throw httpError(
        409,
        'Cannot move lesson: instructor or vehicle is already booked at the new time.'
      );
    }
    throw err;
  } finally {
    await session.endSession();
  }

  const populated = await populateLesson(Lesson.findById(req.params.id));
  res.json(populated);
}

export async function cancelLesson(req, res) {
  const learnerProfile =
    req.user.role === 'learner' ? await Learner.findOne({ user: req.user._id }) : null;

  const existing = await Lesson.findById(req.params.id);
  if (!existing) throw httpError(404, 'Lesson not found');
  assertCanAccessLesson(req.user, existing, learnerProfile);
  if (req.user.role === 'instructor') {
    throw httpError(403, 'Instructors cannot cancel lessons');
  }
  if (existing.status !== 'booked') {
    throw httpError(400, `Lesson is already ${existing.status}`);
  }

  const now = new Date();
  const isLateCancel = existing.startAt.getTime() - now.getTime() < CANCEL_GRACE_MS;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const lesson = await Lesson.findById(req.params.id).session(session);
      if (!lesson || lesson.status !== 'booked') {
        throw httpError(400, 'Lesson is no longer booked');
      }

      await Slot.deleteMany({ lesson: lesson._id }, { session });

      lesson.status = 'cancelled';
      lesson.cancelledAt = now;
      lesson.countedOnCancel = isLateCancel;
      await lesson.save({ session });

      if (isLateCancel) {
        await Learner.findByIdAndUpdate(
          lesson.learner,
          { $inc: { lessonsUsed: 1 } },
          { session }
        );
      }
    });
  } finally {
    await session.endSession();
  }

  const populated = await populateLesson(Lesson.findById(req.params.id));
  res.json({
    lesson: populated,
    countedAsUsed: isLateCancel,
    message: isLateCancel
      ? 'Lesson cancelled within 3 hours — it still counts toward your package.'
      : 'Lesson cancelled with free rescheduling credit retained.',
  });
}

export async function completeLesson(req, res) {
  const { progressNote, skills } = req.body ?? {};
  const existing = await Lesson.findById(req.params.id);
  if (!existing) throw httpError(404, 'Lesson not found');
  assertCanAccessLesson(req.user, existing, null);
  if (existing.status !== 'booked') {
    throw httpError(400, `Cannot complete a ${existing.status} lesson`);
  }
  if (existing.startAt.getTime() > Date.now()) {
    throw httpError(400, 'Cannot mark a future lesson as completed before its scheduled IST start time');
  }

  const cleanSkills = sanitizeSkills(skills);
  const cleanNote = typeof progressNote === 'string' ? progressNote.trim() : undefined;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const lesson = await Lesson.findById(req.params.id).session(session);
      if (!lesson || lesson.status !== 'booked') {
        throw httpError(400, 'Lesson is no longer booked');
      }
      lesson.status = 'completed';
      if (cleanNote !== undefined) lesson.progressNote = cleanNote || undefined;
      if (cleanSkills) {
        lesson.skills = cleanSkills;
        lesson.ratedAt = new Date();
      } else if (cleanNote) {
        lesson.ratedAt = new Date();
      }
      await lesson.save({ session });

      await Learner.findByIdAndUpdate(
        lesson.learner,
        { $inc: { lessonsUsed: 1 } },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  const populated = await populateLesson(Lesson.findById(req.params.id));
  res.json(populated);
}

export async function updateLessonProgress(req, res) {
  const { progressNote, skills } = req.body ?? {};
  const lesson = await Lesson.findById(req.params.id);
  if (!lesson) throw httpError(404, 'Lesson not found');
  assertCanAccessLesson(req.user, lesson, null);
  if (req.user.role === 'learner') {
    throw httpError(403, 'Only instructors or office staff can add progress ratings');
  }

  const cleanSkills = sanitizeSkills(skills);
  if (typeof progressNote === 'string') lesson.progressNote = progressNote.trim() || undefined;
  if (cleanSkills) lesson.skills = cleanSkills;
  lesson.ratedAt = new Date();
  await lesson.save();

  const populated = await populateLesson(Lesson.findById(lesson._id));
  res.json(populated);
}

export async function listVehicles(req, res) {
  const vehicles = await Vehicle.find().sort('type name');
  res.json(vehicles);
}

export async function createVehicle(req, res) {
  const { name, type, registrationNo, transmission, insuranceExpiry, serviceDueDate, pucExpiry } = req.body ?? {};
  if (!name?.trim() || !type || !registrationNo?.trim()) {
    throw httpError(400, 'Name, type, and registration number are required');
  }
  const vehicle = await Vehicle.create({
    name: name.trim(),
    type,
    registrationNo: registrationNo.trim().toUpperCase(),
    transmission: transmission || (type === 'scooter' ? 'automatic' : 'manual'),
    insuranceExpiry: insuranceExpiry ? new Date(insuranceExpiry) : undefined,
    serviceDueDate: serviceDueDate ? new Date(serviceDueDate) : undefined,
    pucExpiry: pucExpiry ? new Date(pucExpiry) : undefined,
    active: true,
  });
  res.status(201).json(vehicle);
}

export async function toggleVehicle(req, res) {
  const vehicle = await Vehicle.findById(req.params.id);
  if (!vehicle) throw httpError(404, 'Vehicle not found');
  const { active, insuranceExpiry, serviceDueDate, pucExpiry } = req.body ?? {};
  if (typeof active === 'boolean') vehicle.active = active;
  if (insuranceExpiry !== undefined) vehicle.insuranceExpiry = insuranceExpiry ? new Date(insuranceExpiry) : undefined;
  if (serviceDueDate !== undefined) vehicle.serviceDueDate = serviceDueDate ? new Date(serviceDueDate) : undefined;
  if (pucExpiry !== undefined) vehicle.pucExpiry = pucExpiry ? new Date(pucExpiry) : undefined;
  if (active === undefined && insuranceExpiry === undefined && serviceDueDate === undefined && pucExpiry === undefined) {
    vehicle.active = !vehicle.active;
  }
  await vehicle.save();
  res.json(vehicle);
}

export async function findDriverAt(req, res) {
  const { at } = req.query;
  if (!at) throw httpError(400, 'Query param "at" (date/time) is required');
  const target = new Date(at);
  if (Number.isNaN(target.getTime())) throw httpError(400, 'Invalid date/time');

  const lesson = await Lesson.findOne({
    vehicle: req.params.id,
    status: { $in: ['booked', 'completed'] },
    startAt: { $lte: target },
    endAt: { $gt: target },
  })
    .populate('instructor', 'name email')
    .populate('learner', 'name phone course')
    .populate('vehicle', 'name registrationNo type');

  res.json({ found: Boolean(lesson), at: target.toISOString(), lesson });
}

export async function addExtraLesson(req, res) {
  const price = Math.max(1, Number(req.body?.price) || 450);
  const learner = await Learner.findById(req.params.id);
  if (!learner) throw httpError(404, 'Learner not found');

  learner.lessonsTotal = (learner.lessonsTotal || 0) + 1;
  learner.fee = (learner.fee || 0) + price;
  learner.feePaid = (learner.amountPaid || 0) >= learner.fee;
  await learner.save();

  const populated = await Learner.findById(learner._id).populate('user', 'name email');
  res.json(attachLearnerExtras(populated));
}

export async function submitPracticeTest(req, res) {
  const score = Math.min(100, Math.max(0, Number(req.body?.score) || 0));
  const learner = await Learner.findOne({ user: req.user._id });
  if (!learner) throw httpError(404, 'No enrolled learner profile linked to your account');

  learner.practiceTestScore = score;
  learner.practiceTestPassed = score >= 60;
  learner.practiceTestAt = new Date();
  await learner.save();
  res.json(attachLearnerExtras(learner));
}

export async function submitLearnerReview(req, res) {
  const rating = Math.min(5, Math.max(1, Number(req.body?.rating) || 5));
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const learner = await Learner.findOne({ user: req.user._id });
  if (!learner) throw httpError(404, 'No enrolled learner profile linked to your account');

  learner.reviewRating = rating;
  learner.reviewText = text || undefined;
  await learner.save();
  res.json(attachLearnerExtras(learner));
}

export async function listUnlinkedUsers(req, res) {
  const linkedIds = await Learner.distinct('user', { user: { $ne: null } });
  const users = await User.find({
    role: 'learner',
    _id: { $nin: linkedIds },
  })
    .select('name email')
    .sort('-createdAt');
  res.json(users);
}

export async function createLearnerDirect(req, res) {
  const {
    name,
    phone,
    email,
    course = 'car',
    pickupAddress,
    hasLearnerLicence = false,
    llIssuedDate,
    prefersFemaleInstructor = false,
  } = req.body ?? {};

  if (!name?.trim() || !/^\d{10}$/.test(phone || '')) {
    throw httpError(400, 'Valid name and 10-digit phone number are required');
  }

  const normalizedEmail = email?.trim().toLowerCase() || undefined;
  const spec = getCourseSpec(course);

  const session = await mongoose.startSession();
  let createdLearnerId;

  try {
    await session.withTransaction(async () => {
      const [enquiry] = await Enquiry.create(
        [
          {
            name: name.trim(),
            phone,
            email: normalizedEmail,
            course: spec.id,
            hasLearnerLicence: Boolean(hasLearnerLicence || llIssuedDate),
            prefersFemaleInstructor: Boolean(prefersFemaleInstructor),
            pickupAddress: pickupAddress?.trim() || undefined,
            status: 'enrolled',
          },
        ],
        { session }
      );

      let linkedUserId;
      if (normalizedEmail) {
        const candidate = await User.findOne({ email: normalizedEmail, role: 'learner' }).session(session);
        if (candidate) {
          const alreadyLinked = await Learner.findOne({ user: candidate._id }).session(session);
          if (!alreadyLinked) linkedUserId = candidate._id;
        }
      }

      const [learner] = await Learner.create(
        [
          {
            enquiry: enquiry._id,
            user: linkedUserId,
            email: normalizedEmail,
            name: name.trim(),
            phone,
            course: spec.id,
            fee: spec.fee,
            govtFee: spec.govtFee,
            amountPaid: 0,
            feePaid: false,
            lessonsTotal: spec.lessonsTotal,
            simulatorTotal: spec.simulatorTotal,
            hasLearnerLicence: Boolean(hasLearnerLicence || llIssuedDate),
            llIssuedDate: llIssuedDate ? new Date(llIssuedDate) : undefined,
            prefersFemaleInstructor: Boolean(prefersFemaleInstructor),
            pickupAddress: pickupAddress?.trim() || undefined,
          },
        ],
        { session }
      );

      createdLearnerId = learner._id;
    });
  } finally {
    await session.endSession();
  }

  const populated = await Learner.findById(createdLearnerId).populate('user', 'name email');
  res.status(201).json(attachLearnerExtras(populated));
}

export async function linkLearnerUser(req, res) {
  const { userId } = req.body ?? {};
  const learner = await Learner.findById(req.params.id);
  if (!learner) throw httpError(404, 'Learner not found');

  if (!userId) {
    learner.user = undefined;
    await learner.save();
    return res.json(learner);
  }

  const user = await User.findOne({ _id: userId, role: 'learner' }).select('name email');
  if (!user) throw httpError(404, 'Registered learner account not found');

  const conflict = await Learner.findOne({ user: user._id, _id: { $ne: learner._id } });
  if (conflict) {
    throw httpError(409, `${user.email} is already linked to ${conflict.name}`);
  }

  learner.user = user._id;
  learner.email = user.email;
  await learner.save();

  const populated = await Learner.findById(learner._id).populate('user', 'name email');
  res.json(populated);
}

export async function toggleLearnerFee(req, res) {
  const learner = await Learner.findById(req.params.id);
  if (!learner) throw httpError(404, 'Learner not found');
  const nextPaid = typeof req.body?.feePaid === 'boolean' ? req.body.feePaid : !learner.feePaid;
  learner.feePaid = nextPaid;
  if (nextPaid && (learner.amountPaid || 0) < (learner.fee || 0)) {
    learner.amountPaid = learner.fee || 0;
  } else if (!nextPaid) {
    learner.amountPaid = 0;
  }
  await learner.save();
  const populated = await Learner.findById(learner._id).populate('user', 'name email');
  res.json(attachLearnerExtras(populated));
}

export async function updateLearnerRto(req, res) {
  const learner = await Learner.findById(req.params.id);
  if (!learner) throw httpError(404, 'Learner not found');
  const {
    hasLearnerLicence,
    llIssuedDate,
    prefersFemaleInstructor,
    simulatorCompleted,
    theoryCompleted,
    passedOnFirstTry,
    mockTestPassed,
    mockTestScore,
    mockTestDate,
    mockTestRemarks,
    permanentLicenceDate,
    documents,
    signature,
  } = req.body ?? {};

  if (typeof hasLearnerLicence === 'boolean') learner.hasLearnerLicence = hasLearnerLicence;
  if (llIssuedDate !== undefined) {
    learner.llIssuedDate = llIssuedDate ? new Date(llIssuedDate) : undefined;
    if (learner.llIssuedDate) learner.hasLearnerLicence = true;
  }
  if (typeof prefersFemaleInstructor === 'boolean') {
    learner.prefersFemaleInstructor = prefersFemaleInstructor;
  }
  if (simulatorCompleted !== undefined) {
    const maxSim = learner.simulatorTotal ?? getCourseSpec(learner.course).simulatorTotal;
    learner.simulatorCompleted = Math.min(maxSim || 4, Math.max(0, Number(simulatorCompleted) || 0));
  }
  if (typeof theoryCompleted === 'boolean') learner.theoryCompleted = theoryCompleted;
  if (typeof passedOnFirstTry === 'boolean') learner.passedOnFirstTry = passedOnFirstTry;
  if (['pending', 'passed', 'failed'].includes(req.body?.rtoTestStatus)) {
    learner.rtoTestStatus = req.body.rtoTestStatus;
  }
  if (req.body?.testDayVehicle !== undefined) {
    learner.testDayVehicle = req.body.testDayVehicle || undefined;
  }
  if (typeof mockTestPassed === 'boolean') learner.mockTestPassed = mockTestPassed;
  if (mockTestScore !== undefined) {
    learner.mockTestScore =
      mockTestScore === '' || mockTestScore === null ? undefined : Math.min(100, Math.max(0, Number(mockTestScore)));
  }
  if (mockTestDate !== undefined) {
    learner.mockTestDate = mockTestDate ? new Date(mockTestDate) : undefined;
  }
  if (typeof mockTestRemarks === 'string') {
    learner.mockTestRemarks = mockTestRemarks.trim() || undefined;
  }
  if (permanentLicenceDate !== undefined) {
    learner.permanentLicenceDate = permanentLicenceDate ? new Date(permanentLicenceDate) : undefined;
  }
  if (documents && typeof documents === 'object') {
    const allowedDocs = ['aadhaarSubmitted', 'ageProofSubmitted', 'llCopySubmitted', 'photosSubmitted', 'form1aSubmitted'];
    const current = learner.documents?.toObject ? learner.documents.toObject() : { ...(learner.documents || {}) };
    for (const k of allowedDocs) {
      if (typeof documents[k] === 'boolean') current[k] = documents[k];
    }
    learner.documents = current;
  }
  if (typeof signature === 'string') {
    learner.signature = signature.startsWith('data:image/') ? signature : undefined;
    learner.signatureSignedAt = learner.signature ? new Date() : undefined;
  }

  await learner.save();
  const populated = await Learner.findById(learner._id).populate('user', 'name email');
  res.json(attachLearnerExtras(populated));
}

export async function saveOwnSignature(req, res) {
  const { signature, prefersFemaleInstructor } = req.body ?? {};
  const learner = await Learner.findOne({ user: req.user._id });
  if (!learner) throw httpError(404, 'No enrolled learner profile linked to your account');

  if (typeof signature === 'string') {
    if (signature && !signature.startsWith('data:image/')) {
      throw httpError(400, 'Invalid signature image');
    }
    learner.signature = signature || undefined;
    learner.signatureSignedAt = signature ? new Date() : undefined;
  }
  if (typeof prefersFemaleInstructor === 'boolean') {
    learner.prefersFemaleInstructor = prefersFemaleInstructor;
  }
  await learner.save();
  res.json(attachLearnerExtras(learner));
}

export async function vehicleBreakdown(req, res) {
  const { date, startTime = '06:00', endTime = '20:00', reason = 'Vehicle breakdown' } = req.body ?? {};
  if (!date) throw httpError(400, 'date is required (YYYY-MM-DD)');

  const brokenVehicle = await Vehicle.findById(req.params.id);
  if (!brokenVehicle) throw httpError(404, 'Vehicle not found');

  const startAt = new Date(`${date}T${startTime}:00+05:30`);
  const endAt = new Date(`${date}T${endTime}:00+05:30`);
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
    throw httpError(400, 'Invalid breakdown time range');
  }
  if ((endAt.getTime() - startAt.getTime()) % SLOT_MS !== 0) {
    throw httpError(400, 'Breakdown duration must be a multiple of 15 minutes');
  }

  const slotCount = (endAt.getTime() - startAt.getTime()) / SLOT_MS;
  if (slotCount > 56) throw httpError(400, 'Breakdown range cannot exceed 14 hours');

  const spareVehicles = await Vehicle.find({
    _id: { $ne: brokenVehicle._id },
    type: brokenVehicle.type,
    active: true,
  }).sort('name');

  const session = await mongoose.startSession();
  const reassigned = [];
  const unassigned = [];
  let createdBlockId = null;

  try {
    await session.withTransaction(async () => {

      const affected = await Lesson.find({
        vehicle: brokenVehicle._id,
        status: 'booked',
        startAt: { $lt: endAt },
        endAt: { $gt: startAt },
      })
        .populate('learner', 'name')
        .session(session);

      for (const lesson of affected) {
        const requiredTimes = [];
        for (let t = lesson.startAt.getTime(); t < lesson.endAt.getTime(); t += SLOT_MS) {
          requiredTimes.push(new Date(t));
        }

        let chosen = null;
        for (const candidate of spareVehicles) {
          const busy = await Slot.exists({
            vehicle: candidate._id,
            startAt: { $in: requiredTimes },
          }).session(session);
          if (!busy) {
            chosen = candidate;
            break;
          }
        }

        if (chosen) {
          await Slot.updateMany(
            { lesson: lesson._id },
            { $set: { vehicle: chosen._id } },
            { session }
          );
          lesson.reassignedFrom = brokenVehicle._id;
          lesson.vehicle = chosen._id;
          await lesson.save({ session });
          reassigned.push({
            lessonId: lesson._id,
            learner: lesson.learner?.name,
            startAt: lesson.startAt,
            newVehicle: `${chosen.name} (${chosen.registrationNo})`,
          });
        } else {
          unassigned.push({
            lessonId: lesson._id,
            learner: lesson.learner?.name,
            startAt: lesson.startAt,
            reason: `No spare ${brokenVehicle.type} available`,
          });
        }
      }

      const [block] = await Block.create(
        [
          {
            targetType: 'vehicle',
            vehicle: brokenVehicle._id,
            startAt,
            endAt,
            reason: `BREAKDOWN: ${reason.trim()}`,
            createdBy: req.user._id,
          },
        ],
        { session }
      );
      createdBlockId = block._id;

      const existingSlots = await Slot.find({
        vehicle: brokenVehicle._id,
        startAt: { $gte: startAt, $lt: endAt },
      })
        .select('startAt')
        .session(session);
      const heldSet = new Set(existingSlots.map((s) => s.startAt.getTime()));

      const blockSlots = [];
      for (let i = 0; i < slotCount; i++) {
        const t = startAt.getTime() + i * SLOT_MS;
        if (!heldSet.has(t)) {
          blockSlots.push({
            block: block._id,
            vehicle: brokenVehicle._id,
            startAt: new Date(t),
          });
        }
      }
      if (blockSlots.length > 0) {
        await Slot.insertMany(blockSlots, { session });
      }
      await Vehicle.findByIdAndUpdate(
        brokenVehicle._id,
        { $inc: { breakdownCount: 1 } },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  const block = await Block.findById(createdBlockId).populate('vehicle', 'name registrationNo type');
  res.status(201).json({
    block,
    reassignedCount: reassigned.length,
    reassigned,
    unassignedCount: unassigned.length,
    unassigned,
    message:
      reassigned.length > 0
        ? `Moved ${reassigned.length} lesson(s) to spare ${brokenVehicle.type}(s) and blocked ${brokenVehicle.name}.`
        : unassigned.length > 0
        ? `Blocked free slots, but ${unassigned.length} lesson(s) had no spare ${brokenVehicle.type}.`
        : `${brokenVehicle.name} blocked (no overlapping lessons).`,
  });
}

export async function listBlocks(req, res) {
  const blocks = await Block.find()
    .populate('vehicle', 'name registrationNo type')
    .populate('instructor', 'name email')
    .sort('-startAt');
  res.json(blocks);
}

export async function createBlock(req, res) {
  const { targetType, vehicleId, instructorId, date, startTime, endTime, reason } = req.body ?? {};
  if (!['vehicle', 'instructor'].includes(targetType)) {
    throw httpError(400, 'targetType must be vehicle or instructor');
  }
  if (!reason?.trim() || !date || !startTime || !endTime) {
    throw httpError(400, 'date, startTime, endTime, and reason are required');
  }
  if (targetType === 'vehicle' && !vehicleId) throw httpError(400, 'vehicleId is required');
  if (targetType === 'instructor' && !instructorId) throw httpError(400, 'instructorId is required');

  const startAt = new Date(`${date}T${startTime}:00+05:30`);
  const endAt = new Date(`${date}T${endTime}:00+05:30`);
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
    throw httpError(400, 'End time must be after start time');
  }
  if ((endAt.getTime() - startAt.getTime()) % SLOT_MS !== 0) {
    throw httpError(400, 'Block duration must be a multiple of 15 minutes');
  }

  const slotCount = (endAt.getTime() - startAt.getTime()) / SLOT_MS;
  if (slotCount > 56) {
    throw httpError(400, 'Block cannot exceed 14 hours in one day');
  }

  const session = await mongoose.startSession();
  let createdId;
  try {
    await session.withTransaction(async () => {
      const [block] = await Block.create(
        [
          {
            targetType,
            vehicle: targetType === 'vehicle' ? vehicleId : undefined,
            instructor: targetType === 'instructor' ? instructorId : undefined,
            startAt,
            endAt,
            reason: reason.trim(),
            createdBy: req.user._id,
          },
        ],
        { session }
      );

      const slots = [];
      for (let i = 0; i < slotCount; i++) {
        slots.push({
          block: block._id,
          vehicle: targetType === 'vehicle' ? vehicleId : undefined,
          instructor: targetType === 'instructor' ? instructorId : undefined,
          startAt: new Date(startAt.getTime() + i * SLOT_MS),
        });
      }
      await Slot.insertMany(slots, { session });
      createdId = block._id;
    });
  } catch (err) {
    if (err.code === 11000) {
      throw httpError(
        409,
        'That vehicle or instructor already has a booked lesson or block in this time range.'
      );
    }
    throw err;
  } finally {
    await session.endSession();
  }

  const populated = await Block.findById(createdId)
    .populate('vehicle', 'name registrationNo type')
    .populate('instructor', 'name email');
  res.status(201).json(populated);
}

export async function deleteBlock(req, res) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const block = await Block.findById(req.params.id).session(session);
      if (!block) throw httpError(404, 'Block not found');
      await Slot.deleteMany({ block: block._id }, { session });
      await block.deleteOne({ session });
    });
  } finally {
    await session.endSession();
  }
  res.json({ deleted: true, id: req.params.id });
}
