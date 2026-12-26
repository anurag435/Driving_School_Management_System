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
  updateLessonProgress,
  listVehicles,
  createVehicle,
  toggleVehicle,
  findDriverAt,
  vehicleBreakdown,
  listUnlinkedUsers,
  createLearnerDirect,
  linkLearnerUser,
  addExtraLesson,
  toggleLearnerFee,
  updateLearnerRto,
  saveOwnSignature,
  submitPracticeTest,
  submitLearnerReview,
  listBlocks,
  createBlock,
  deleteBlock,
} from '../controllers/lessonController.js';

const router = Router();
router.use(protect);

router.get('/meta', getMeta);
router.get('/availability', getAvailability);
router.patch('/my-signature', allow('learner'), saveOwnSignature);
router.post('/practice-test', allow('learner'), submitPracticeTest);
router.post('/my-review', allow('learner'), submitLearnerReview);
router.get('/vehicles', allow('owner', 'office'), listVehicles);
router.post('/vehicles', allow('owner', 'office'), createVehicle);
router.patch('/vehicles/:id', allow('owner', 'office'), toggleVehicle);
router.get('/vehicles/:id/driver-at', allow('owner', 'office'), findDriverAt);
router.post('/vehicles/:id/breakdown', allow('owner', 'office'), vehicleBreakdown);
router.get('/blocks', allow('owner', 'office', 'instructor'), listBlocks);
router.post('/blocks', allow('owner', 'office'), createBlock);
router.delete('/blocks/:id', allow('owner', 'office'), deleteBlock);
router.get('/unlinked-users', allow('owner', 'office'), listUnlinkedUsers);
router.post('/learners', allow('owner', 'office'), createLearnerDirect);
router.post('/learners/:id/extra-lesson', allow('owner', 'office'), addExtraLesson);
router.patch('/learners/:id/link-user', allow('owner', 'office'), linkLearnerUser);
router.patch('/learners/:id/fee', allow('owner', 'office'), toggleLearnerFee);
router.patch('/learners/:id/rto', allow('owner', 'office'), updateLearnerRto);
router.get('/', listLessons);
router.post('/', allow('owner', 'office', 'learner'), bookLesson);
router.patch('/:id/move', allow('owner', 'office', 'learner'), moveLesson);
router.post('/:id/cancel', allow('owner', 'office', 'learner'), cancelLesson);
router.post('/:id/complete', allow('owner', 'office', 'instructor'), completeLesson);
router.patch('/:id/progress', allow('owner', 'office', 'instructor'), updateLessonProgress);

export default router;
