import { Router } from 'express';
import Enquiry from '../models/Enquiry.js';
import Learner from '../models/Learner.js';
import { protect, allow } from '../middleware/auth.js';

const COURSES = {
  'two-wheeler': { fee: 3500, lessonsTotal: 10 },
  car: { fee: 7500, lessonsTotal: 20 },
  'car-licence': { fee: 10500, lessonsTotal: 20 },
  refresher: { fee: 700, lessonsTotal: 1 },
};

const router = Router();
router.use(protect, allow('owner', 'office'));

router.get('/', async (req, res) => {
  res.json(await Enquiry.find().sort('-createdAt'));
});

router.post('/', async (req, res) => {
  const { name, phone, course, hasLearnerLicence, pickupAddress, trialAt } = req.body ?? {};
  const enquiry = await Enquiry.create({
    name, phone, course, hasLearnerLicence, pickupAddress,
    trialAt: trialAt || undefined,
    status: trialAt ? 'trial' : 'new',
  });
  res.status(201).json(enquiry);
});

router.post('/:id/enrol', async (req, res) => {
  const e = await Enquiry.findById(req.params.id);
  if (!e) return res.status(404).json({ message: 'Enquiry not found' });
  if (e.status === 'enrolled') return res.status(409).json({ message: 'Already enrolled' });

  const { name, phone, course, hasLearnerLicence, pickupAddress } = e;
  const learner = await Learner.create({
    enquiry: e._id, name, phone, course, hasLearnerLicence, pickupAddress, ...COURSES[course],
  });
  e.status = 'enrolled';
  await e.save();
  res.status(201).json(learner);
});

export default router;