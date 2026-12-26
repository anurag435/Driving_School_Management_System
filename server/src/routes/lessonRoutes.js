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
} from '../controllers/lessonController.js';

const router = Router();
router.use(protect);

router.get('/meta', getMeta);
router.get('/availability', getAvailability);
router.get('/', listLessons);
router.post('/', allow('owner', 'office', 'learner'), bookLesson);
router.patch('/:id/move', allow('owner', 'office', 'learner'), moveLesson);
router.post('/:id/cancel', allow('owner', 'office', 'learner'), cancelLesson);
router.post('/:id/complete', allow('owner', 'office', 'instructor'), completeLesson);

export default router;
