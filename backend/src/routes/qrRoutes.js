const express = require('express');
const router = express.Router();
const {
  verifyPickup,
  verifyDelivery,
  getTaskVerificationStatus,
  regenerateToken,
} = require('../controllers/qrController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');

router.use(protect);

// Donor scans volunteer's pickup QR to verify pickup
router.post('/pickup/verify', authorize('donor', 'admin'), verifyPickup);

// NGO scans volunteer's delivery QR to verify delivery
router.post('/delivery/verify', authorize('recipient', 'admin'), verifyDelivery);

// Get current task QR verification status (accessible to all mission participants)
router.get('/tasks/:id/status', getTaskVerificationStatus);

// Regenerate expired/revoked token (donor for PICKUP, volunteer for DELIVERY)
router.post('/tasks/:id/regenerate', regenerateToken);

module.exports = router;
