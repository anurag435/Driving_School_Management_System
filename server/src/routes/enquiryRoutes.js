import { Router } from 'express';
import Enquiry from '../models/Enquiry.js';
import Learner from '../models/Learner.js';
import User from '../models/User.js';
import { protect, allow } from '../middleware/auth.js';
import { getCourseSpec } from '../utils/courses.js';

const ALLOWED_STATUS_UPDATES = ['new', 'trial', 'lost'];

const router = Router();
router.use(protect, allow('owner', 'office'));

router.get('/', async (req, res) => {
  res.json(await Enquiry.find().sort('-createdAt'));
});

router.post('/', async (req, res) => {
  const {
    name,
    phone,
    email,
    source,
    course,
    hasLearnerLicence,
    prefersFemaleInstructor,
    pickupAddress,
    trialAt,
  } = req.body ?? {};
  const enquiry = await Enquiry.create({
    name,
    phone,
    email: email?.trim().toLowerCase() || undefined,
    source: ['call', 'walk-in', 'whatsapp'].includes(source) ? source : 'call',
    course,
    hasLearnerLicence,
    prefersFemaleInstructor: Boolean(prefersFemaleInstructor),
    pickupAddress,
    trialAt: trialAt || undefined,
    status: trialAt ? 'trial' : 'new',
  });
  res.status(201).json(enquiry);
});

router.patch('/:id', async (req, res) => {
  const enquiry = await Enquiry.findById(req.params.id);
  if (!enquiry) return res.status(404).json({ message: 'Enquiry not found' });

  const { status, email, pickupAddress, hasLearnerLicence, trialAt } = req.body ?? {};
  if (status !== undefined) {
    if (enquiry.status === 'enrolled') {
      return res.status(400).json({ message: 'Cannot change status of an enrolled enquiry' });
    }
    if (!ALLOWED_STATUS_UPDATES.includes(status)) {
      return res.status(400).json({ message: 'Status must be new, trial, or lost' });
    }
    enquiry.status = status;
  }
  if (email !== undefined) enquiry.email = email?.trim().toLowerCase() || undefined;
  if (pickupAddress !== undefined) enquiry.pickupAddress = pickupAddress.trim();
  if (hasLearnerLicence !== undefined) enquiry.hasLearnerLicence = Boolean(hasLearnerLicence);
  if (trialAt !== undefined) enquiry.trialAt = trialAt || undefined;

  await enquiry.save();
  res.json(enquiry);
});

router.delete('/:id', async (req, res) => {
  const enquiry = await Enquiry.findById(req.params.id);
  if (!enquiry) return res.status(404).json({ message: 'Enquiry not found' });
  if (enquiry.status === 'enrolled') {
    return res.status(400).json({ message: 'Cannot delete an already enrolled enquiry' });
  }
  await enquiry.deleteOne();
  res.json({ deleted: true, id: req.params.id });
});

router.post('/:id/enrol', async (req, res) => {
  const e = await Enquiry.findById(req.params.id);
  if (!e) return res.status(404).json({ message: 'Enquiry not found' });
  if (e.status === 'enrolled') return res.status(409).json({ message: 'Already enrolled' });

  const { name, phone, email, course, hasLearnerLicence, prefersFemaleInstructor, pickupAddress } = e;

  let linkedUser = null;
  if (email) {
    const candidate = await User.findOne({ email: email.toLowerCase(), role: 'learner' });
    if (candidate) {
      const alreadyLinked = await Learner.findOne({ user: candidate._id });
      if (!alreadyLinked) linkedUser = candidate._id;
    }
  }

  const spec = getCourseSpec(course);
  const learner = await Learner.create({
    enquiry: e._id,
    user: linkedUser || undefined,
    email: email || undefined,
    name,
    phone,
    course,
    hasLearnerLicence,
    prefersFemaleInstructor: Boolean(prefersFemaleInstructor),
    pickupAddress,
    fee: spec.fee,
    govtFee: spec.govtFee,
    lessonsTotal: spec.lessonsTotal,
    simulatorTotal: spec.simulatorTotal,
  });
  e.status = 'enrolled';
  await e.save();
  res.status(201).json(learner);
});

export default router;
