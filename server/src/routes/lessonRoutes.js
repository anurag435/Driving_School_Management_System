import { Router } from 'express';
import { protect, allow } from '../middleware/auth.js';
import {
  getMeta,
  getAvailability,
  listLessons,
  bookLesson,
  moveLesson,
  cancelLesson,
  completeLesson,
  listVehicles,
  createVehicle,
  toggleVehicle,
  listUnlinkedUsers,
  linkLearnerUser,
  toggleLearnerFee,
} from '../controllers/lessonController.js';

const router = Router();
router.use(protect);

router.get('/meta', getMeta);
router.get('/availability', getAvailability);
router.get('/vehicles', allow('owner', 'office'), listVehicles);
router.post('/vehicles', allow('owner', 'office'), createVehicle);
router.patch('/vehicles/:id', allow('owner', 'office'), toggleVehicle);
router.get('/unlinked-users', allow('owner', 'office'), listUnlinkedUsers);
router.patch('/learners/:id/link-user', allow('owner', 'office'), linkLearnerUser);
router.patch('/learners/:id/fee', allow('owner', 'office'), toggleLearnerFee);
router.get('/', listLessons);
router.post('/', allow('owner', 'office', 'learner'), bookLesson);
router.patch('/:id/move', allow('owner', 'office', 'learner'), moveLesson);
router.post('/:id/cancel', allow('owner', 'office', 'learner'), cancelLesson);
router.post('/:id/complete', allow('owner', 'office', 'instructor'), completeLesson);

export default router;
