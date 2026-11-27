const express = require('express');
const router = express.Router();
const {
  getAvailableTasks,
  getMyTasks,
  getTaskDetails,
  acceptTask,
  getMissionPass,
  updateLocation,
  getLocation,
  getVolunteerHistory,
  getVolunteerAchievements,
  getVolunteerLeaderboard,
  confirmPickup,
  confirmDelivery,
  cancelTask,
  getVolunteerStats,
  startPickupRoute,
  arriveAtDonor,
  startDelivery,
  arriveAtNgo,
  getDonorPickupQr,
  getDeliveryQr,
  getMissionReceipt,
} = require('../controllers/volunteerController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');

// All volunteer endpoints require authentication
router.use(protect);

// --- Volunteer Lists ---
router.get('/available-tasks', authorize('volunteer', 'admin'), getAvailableTasks);
router.get('/my-tasks', authorize('volunteer', 'admin'), getMyTasks);
router.get('/stats', authorize('volunteer', 'admin'), getVolunteerStats);
router.get('/history', authorize('volunteer', 'admin'), getVolunteerHistory);
router.get('/achievements', authorize('volunteer', 'admin'), getVolunteerAchievements);
router.get('/leaderboard', authorize('volunteer', 'admin'), getVolunteerLeaderboard);

// --- Task Detail & Accept ---
router.get('/tasks/:id', authorize('volunteer', 'donor', 'recipient', 'admin'), getTaskDetails);
router.get('/tasks/:id/details', authorize('volunteer', 'donor', 'recipient', 'admin'), getTaskDetails);
router.put('/tasks/:id/accept', authorize('volunteer', 'admin'), acceptTask);
router.put('/tasks/:id/cancel', authorize('volunteer', 'admin'), cancelTask);

// --- Phase-3 Granular Status Transitions (Volunteer only) ---
router.put('/tasks/:id/start-pickup-route', authorize('volunteer', 'admin'), startPickupRoute);
router.put('/tasks/:id/arrive-donor', authorize('volunteer', 'admin'), arriveAtDonor);
router.put('/tasks/:id/start-delivery', authorize('volunteer', 'admin'), startDelivery);
router.put('/tasks/:id/arrive-ngo', authorize('volunteer', 'admin'), arriveAtNgo);

// --- QR Passes ---
// Donor displays their pickup QR to the volunteer
router.get('/tasks/:id/donor-qr', authorize('donor', 'admin'), getDonorPickupQr);
// Volunteer gets their delivery QR (shown to NGO for scanning)
router.get('/tasks/:id/delivery-qr', authorize('volunteer', 'admin'), getDeliveryQr);
// Legacy combined mission-pass (kept for backward compatibility)
router.get('/tasks/:id/mission-pass', authorize('volunteer', 'admin'), getMissionPass);
router.get('/tasks/:id/qr', authorize('volunteer', 'admin'), getMissionPass);

// --- Mission Receipt ---
router.get('/tasks/:id/receipt', getMissionReceipt);

// --- Live Location ---
router.post('/tasks/:id/location', authorize('volunteer', 'admin'), updateLocation);
// Location read available to all authorized mission participants
router.get('/tasks/:id/location', getLocation);

// --- Legacy Manual Fallbacks (kept for backward compatibility) ---
router.put('/tasks/:id/pickup', authorize('volunteer', 'admin'), confirmPickup);
router.put('/tasks/:id/deliver', authorize('volunteer', 'admin'), confirmDelivery);

module.exports = router;
