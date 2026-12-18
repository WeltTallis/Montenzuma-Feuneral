import { protect, authorizeAny } from '../../../services/app-global/middlewares/authMiddleware';
import {
  createDeceasedPaymentLink,
  getPublicDeceasedPayment,
  requestPublicDeceasedPayment,
  requestStaffDeceasedPayment,
} from '../controllers/paymentLinkController';
import { Router } from 'express';

const router = Router();

router.get('/public/payments/:token', getPublicDeceasedPayment);
router.post('/public/payments/:token/stkpush', requestPublicDeceasedPayment);
router.post('/payments/:deceased_id/stkpush', protect, authorizeAny, requestStaffDeceasedPayment);
router.post('/payments/:deceased_id/payment-link', protect, authorizeAny, createDeceasedPaymentLink);

export default router;
