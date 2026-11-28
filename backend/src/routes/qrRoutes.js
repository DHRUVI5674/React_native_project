const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
  verifyPickup,
  verifyDelivery,
  getTaskVerificationStatus,
  regenerateToken,
  generatePickupQr,
  getDeliveryQr,
  getVolunteerIdQr,
  revokeVolunteerIdQr,
  verifyVolunteerId,
} = require('../controllers/qrController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');

const qrVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many QR verification attempts. Please wait a few minutes and try again.',
  },
});

router.use(protect);

// ─── Flow 1: Donor Generates Pickup QR ──────────────────────────────────────
router.post('/tasks/:taskId/pickup/generate', authorize('donor', 'admin'), generatePickupQr);
router.get('/tasks/:taskId/pickup', authorize('donor', 'admin'), generatePickupQr);
router.post('/tasks/:id/pickup/generate', authorize('donor', 'admin'), generatePickupQr);
router.get('/tasks/:id/pickup', authorize('donor', 'admin'), generatePickupQr);

// ─── Flow 2: Volunteer Scans Pickup QR & Retrieves Delivery Pass ────────────
router.post('/pickup/verify', qrVerifyLimiter, authorize('volunteer', 'admin'), verifyPickup);
router.get('/tasks/:taskId/delivery', authorize('volunteer', 'admin'), getDeliveryQr);
router.get('/tasks/:id/delivery', authorize('volunteer', 'admin'), getDeliveryQr);

// ─── Flow 3: NGO Scans Volunteer Delivery Pass ──────────────────────────────
router.post('/delivery/verify', qrVerifyLimiter, authorize('recipient', 'admin'), verifyDelivery);

// ─── Flow 4: Volunteer Identity QR ──────────────────────────────────────────
router.get('/volunteer-id', authorize('volunteer', 'admin'), getVolunteerIdQr);
router.post('/volunteer-id/generate', authorize('volunteer', 'admin'), getVolunteerIdQr);
router.post('/volunteer-id/revoke', authorize('volunteer', 'admin'), revokeVolunteerIdQr);
router.post('/volunteer-id/verify', qrVerifyLimiter, authorize('donor', 'recipient', 'admin'), verifyVolunteerId);

// ─── Verification Status & Safe Regeneration ────────────────────────────────
router.get('/tasks/:id/status', getTaskVerificationStatus);
router.post('/tasks/:id/regenerate', regenerateToken);

module.exports = router;
