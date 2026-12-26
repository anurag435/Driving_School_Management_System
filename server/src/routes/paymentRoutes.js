import { Router } from 'express';
import { protect, allow } from '../middleware/auth.js';
import {
  listPayments,
  recordPayment,
  getPaymentBill,
  createGatewayOrder,
  verifyGatewayPayment,
} from '../controllers/paymentController.js';

const router = Router();
router.use(protect);

router.get('/', allow('owner', 'office', 'learner'), listPayments);
router.post('/', allow('owner', 'office'), recordPayment);
router.post('/gateway/order', allow('owner', 'office', 'learner'), createGatewayOrder);
router.post('/gateway/verify', allow('owner', 'office', 'learner'), verifyGatewayPayment);
router.get('/:id/bill', allow('owner', 'office', 'learner'), getPaymentBill);

export default router;
