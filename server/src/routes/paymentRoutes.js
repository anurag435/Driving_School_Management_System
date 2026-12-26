import { Router } from 'express';
import { protect, allow } from '../middleware/auth.js';
import { listPayments, recordPayment, getPaymentBill } from '../controllers/paymentController.js';

const router = Router();
router.use(protect);

router.get('/', allow('owner', 'office', 'learner'), listPayments);
router.post('/', allow('owner', 'office'), recordPayment);
router.get('/:id/bill', allow('owner', 'office', 'learner'), getPaymentBill);

export default router;
