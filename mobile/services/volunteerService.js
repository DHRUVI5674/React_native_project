import api from './api';

export const volunteerService = {
  // ─── Mission Discovery ─────────────────────────────────────────────────────
  async getAvailableTasks() {
    return await api.get('/volunteer/available-tasks');
  },

  async getMyTasks() {
    return await api.get('/volunteer/my-tasks');
  },

  async getTaskDetails(taskId) {
    return await api.get(`/volunteer/tasks/${taskId}`);
  },

  // ─── Mission Acceptance & Release ──────────────────────────────────────────
  async acceptTask(taskId) {
    return await api.put(`/volunteer/tasks/${taskId}/accept`);
  },

  async cancelTask(taskId, reason = '') {
    return await api.put(`/volunteer/tasks/${taskId}/cancel`, { reason });
  },

  // ─── Phase-3 Status Transitions ────────────────────────────────────────────
  async startPickupRoute(taskId) {
    return await api.put(`/volunteer/tasks/${taskId}/start-pickup-route`);
  },

  async arriveAtDonor(taskId) {
    return await api.put(`/volunteer/tasks/${taskId}/arrive-donor`);
  },

  async startDelivery(taskId) {
    return await api.put(`/volunteer/tasks/${taskId}/start-delivery`);
  },

  async arriveAtNgo(taskId) {
    return await api.put(`/volunteer/tasks/${taskId}/arrive-ngo`);
  },

  // ─── QR Passes ─────────────────────────────────────────────────────────────
  // Donor fetches their pickup QR (displayed on donor's screen for volunteer to see)
  async getDonorPickupQr(taskId) {
    return await api.get(`/volunteer/tasks/${taskId}/donor-qr`);
  },

  // Volunteer fetches their delivery QR (shown to NGO for scanning)
  async getDeliveryQr(taskId) {
    return await api.get(`/volunteer/tasks/${taskId}/delivery-qr`);
  },

  // Legacy combined mission-pass (backward compatibility)
  async getMissionPass(taskId) {
    return await api.get(`/volunteer/tasks/${taskId}/mission-pass`);
  },

  // Regenerate an expired QR token
  async regenerateQrToken(taskId, purpose) {
    return await api.post(`/qr/tasks/${taskId}/regenerate`, { purpose });
  },

  // ─── QR Verification (called by Donor and NGO QR scanners) ─────────────────
  async verifyPickupQr(token, taskId) {
    return await api.post('/qr/pickup/verify', { token, taskId });
  },

  async verifyDeliveryQr(token, taskId) {
    return await api.post('/qr/delivery/verify', { token, taskId });
  },

  async getQrStatus(taskId) {
    return await api.get(`/qr/tasks/${taskId}/status`);
  },

  // ─── Live Location ──────────────────────────────────────────────────────────
  async updateLocation(taskId, locationData) {
    return await api.post(`/volunteer/tasks/${taskId}/location`, locationData);
  },

  async getLocation(taskId) {
    return await api.get(`/volunteer/tasks/${taskId}/location`);
  },

  // ─── Mission Receipt ────────────────────────────────────────────────────────
  async getMissionReceipt(taskId) {
    return await api.get(`/volunteer/tasks/${taskId}/receipt`);
  },

  // ─── History, Achievements & Stats ─────────────────────────────────────────
  async getVolunteerHistory() {
    return await api.get('/volunteer/history');
  },

  async getVolunteerAchievements() {
    return await api.get('/volunteer/achievements');
  },

  async getVolunteerLeaderboard() {
    return await api.get('/volunteer/leaderboard');
  },

  async getVolunteerStats() {
    return await api.get('/volunteer/stats');
  },

  // ─── Manual Fallback Transitions (legacy) ──────────────────────────────────
  async confirmPickup(taskId) {
    return await api.put(`/volunteer/tasks/${taskId}/pickup`);
  },

  async confirmDelivery(taskId) {
    return await api.put(`/volunteer/tasks/${taskId}/deliver`);
  },
};
