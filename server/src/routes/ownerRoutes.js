import { Router } from 'express';
import { protect, allow } from '../middleware/auth.js';
import {
  getOwnerOverview,
  addVehicleExpense,
  deleteVehicleExpense,
} from '../controllers/ownerController.js';

const router = Router();
router.use(protect, allow('owner'));

router.get('/overview', getOwnerOverview);
router.post('/expenses', addVehicleExpense);
router.delete('/expenses/:id', deleteVehicleExpense);

export default router;
