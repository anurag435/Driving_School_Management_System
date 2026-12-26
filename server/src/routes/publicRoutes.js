import { Router } from 'express';
import Learner from '../models/Learner.js';
import Lesson from '../models/Lesson.js';
import { attachLearnerExtras } from '../utils/licenceDates.js';

const router = Router();

const SKILL_KEYS = ['steering', 'clutch', 'traffic', 'parking', 'signals'];

// Public, read-only parent progress report accessed via unguessable parentShareToken.
router.get('/progress/:token', async (req, res) => {
  const { token } = req.params;
  if (!token || token.length < 16) {
    return res.status(404).json({ message: 'Progress link not found' });
  }

  const learner = await Learner.findOne({ parentShareToken: token });
  if (!learner) return res.status(404).json({ message: 'Progress link not found or expired' });

  const lessons = await Lesson.find({ learner: learner._id })
    .populate('instructor', 'name')
    .populate('vehicle', 'name type registrationNo')
    .sort('-startAt');

  const skillAverages = {};
  for (const key of SKILL_KEYS) {
    const vals = lessons
      .map((l) => l.skills?.[key])
      .filter((v) => typeof v === 'number' && v >= 1 && v <= 5);
    skillAverages[key] = vals.length
      ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10
      : null;
  }

  const extra = attachLearnerExtras(learner);
  const bookedCount = lessons.filter((l) => l.status === 'booked').length;
  const maskedPhone = learner.phone ? `••••••${learner.phone.slice(-4)}` : '';

  res.json({
    learner: {
      name: extra.name,
      maskedPhone,
      course: extra.course,
      pickupAddress: extra.pickupAddress,
      lessonsTotal: extra.lessonsTotal,
      lessonsUsed: extra.lessonsUsed,
      bookedCount,
      lessonsRemaining: Math.max(0, (extra.lessonsTotal || 0) - (extra.lessonsUsed || 0) - bookedCount),
      hasLearnerLicence: extra.hasLearnerLicence,
      licenceInfo: extra.licenceInfo,
      mockTestPassed: extra.mockTestPassed,
      mockTestScore: extra.mockTestScore,
      mockTestDate: extra.mockTestDate,
      mockTestRemarks: extra.mockTestRemarks,
      documents: extra.documents,
      hasSignature: Boolean(extra.signature),
    },
    skillAverages,
    lessons: lessons.map((l) => ({
      _id: l._id,
      startAt: l.startAt,
      endAt: l.endAt,
      durationMinutes: l.durationMinutes,
      vehicleType: l.vehicleType,
      vehicle: l.vehicle?.name,
      instructor: l.instructor?.name,
      status: l.status,
      countedOnCancel: l.countedOnCancel,
      progressNote: l.progressNote,
      skills: l.skills,
      ratedAt: l.ratedAt,
    })),
  });
});

export default router;
