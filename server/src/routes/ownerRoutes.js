import { Router } from 'express';
import { protect, allow } from '../middleware/auth.js';
import { getOwnerOverview } from '../controllers/ownerController.js';

const router = Router();
router.use(protect, allow('owner'));

router.get('/overview', getOwnerOverview);

export default router;
