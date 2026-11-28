const crypto = require('crypto');
const mongoose = require('mongoose');
const Task = require('../models/Task');
const Donation = require('../models/Donation');
const Request = require('../models/Request');
const QrToken = require('../models/QrToken');
const User = require('../models/User');
const { createNotification } = require('../utils/notificationHelper');
const { hashToken, encryptToken, decryptToken, generatePassId } = require('../utils/qrCrypto');

// Haversine distance in km
const computeDistanceKm = (coords1, coords2) => {
  if (!Array.isArray(coords1) || !Array.isArray(coords2)) return null;
  if (coords1.length < 2 || coords2.length < 2) return null;
  const [lng1, lat1] = coords1;
  const [lng2, lat2] = coords2;
  if (!lat1 || !lng1 || !lat2 || !lng2) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return `${Math.round(R * c * 10) / 10} km`;
};

const buildDeliveryPassResponse = (task, qrRecord, rawToken) => {
  const donationId = task.donation?._id?.toString() || task.donation?.toString();
  const volunteerId = task.volunteer?._id?.toString() || task.volunteer?.toString();
  const passId = qrRecord.passId || task.deliveryPassId || generatePassId('BS-DP');
  const qrPayload = JSON.stringify({
    bhojanSevaPass: true,
    passId,
    taskId: task._id.toString(),
    donationId,
    purpose: 'DELIVERY',
    token: rawToken,
    volunteerId,
    timestamp: qrRecord.issuedAt ? new Date(qrRecord.issuedAt).getTime() : Date.now(),
  });

  return {
    passId,
    taskId: task._id.toString(),
    donationId,
    purpose: 'DELIVERY',
    token: rawToken,
    qrPayload,
    expiresAt: qrRecord.expiresAt,
    foodTitle: task.donation?.title || 'Surplus Food Batch',
    quantity: task.donation?.quantity || 0,
    unit: task.donation?.unit || 'servings',
    peopleServed: task.donation?.peopleServed || 0,
    ngoName:
      task.request?.recipient?.organizationName ||
      task.request?.recipient?.name ||
      task.recipientContact?.name ||
      'Recipient NGO',
    pickupVerifiedAt: task.pickupVerifiedAt || task.pickupTime,
    deliveryStatus: task.status === 'DELIVERED' ? 'Delivered' : 'Awaiting Delivery',
  };
};

// @desc    Volunteer scans Donor's Pickup QR code to verify pickup & auto-generate Delivery Pass
// @route   POST /api/qr/pickup/verify
// @access  Private (Volunteer, Admin)
const verifyPickup = async (req, res, next) => {
  try {
    const { token, taskId, expectedTaskId, donationId } = req.body;

    if (!token || !taskId) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Invalid QR code. Both token and taskId are required.',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Invalid QR code.',
      });
    }

    if (expectedTaskId && expectedTaskId !== taskId) {
      return res.status(400).json({
        success: false,
        code: 'WRONG_TASK',
        message: 'This QR code does not match the selected mission.',
      });
    }

    const task = await Task.findById(taskId)
      .populate({ path: 'donation', populate: { path: 'donor', select: 'name phone organizationName address location' } })
      .populate({ path: 'request', populate: { path: 'recipient', select: 'name phone organizationName address location' } })
      .populate('volunteer', 'name phone email avatar');

    if (!task) {
      return res.status(404).json({
        success: false,
        code: 'TASK_NOT_FOUND',
        message: 'Delivery mission not found.',
      });
    }

    // Verify authenticated volunteer is assigned to this task
    const assignedVolId = task.volunteer?._id?.toString() || task.volunteer?.toString();
    if (!assignedVolId || (assignedVolId !== req.user._id.toString() && req.user.role !== 'admin')) {
      return res.status(403).json({
        success: false,
        code: 'UNAUTHORIZED_VOLUNTEER',
        message: 'This task is not assigned to you.',
      });
    }

    // Verify donation matches if donationId is embedded in QR
    const actualDonationId = task.donation?._id?.toString() || task.donation?.toString();
    if (donationId && actualDonationId && donationId !== actualDonationId) {
      return res.status(400).json({
        success: false,
        code: 'DONATION_MISMATCH',
        message: 'This donation does not match the mission.',
      });
    }

    if (task.status === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        code: 'TASK_CANCELLED',
        message: 'This mission has been cancelled.',
      });
    }

    const tHash = hashToken(token);
    const qrRecord = await QrToken.findOne({
      task: taskId,
      tokenHash: tHash,
    });

    if (!qrRecord) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Invalid QR code.',
      });
    }

    if (qrRecord.purpose !== 'PICKUP') {
      return res.status(400).json({
        success: false,
        code: 'WRONG_PURPOSE',
        message: 'Invalid QR code. Please scan the Donor Pickup QR, not a Delivery Pass.',
      });
    }

    if (qrRecord.status === 'USED') {
      return res.status(409).json({
        success: false,
        code: 'QR_ALREADY_USED',
        message: 'QR already used.',
      });
    }

    if (qrRecord.status === 'REVOKED') {
      return res.status(400).json({
        success: false,
        code: 'QR_REVOKED',
        message: 'This QR code has been revoked. Ask the donor to refresh it.',
      });
    }

    if (qrRecord.status === 'EXPIRED' || (qrRecord.expiresAt && new Date() > qrRecord.expiresAt)) {
      if (qrRecord.status !== 'EXPIRED') {
        qrRecord.status = 'EXPIRED';
        await qrRecord.save();
      }
      return res.status(400).json({
        success: false,
        code: 'QR_EXPIRED',
        message: 'QR code expired.',
      });
    }

    if (!['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR'].includes(task.status)) {
      return res.status(409).json({
        success: false,
        code: 'ALREADY_PICKED_UP',
        message: 'Pickup has already been verified for this mission.',
      });
    }

    const now = new Date();

    // Atomic single-use claim on the QR token to prevent replay race conditions
    const consumedQr = await QrToken.findOneAndUpdate(
      { _id: qrRecord._id, status: 'ACTIVE' },
      { $set: { status: 'USED', usedAt: now, usedBy: req.user._id } },
      { new: true }
    );

    if (!consumedQr) {
      return res.status(409).json({
        success: false,
        code: 'QR_ALREADY_USED',
        message: 'QR already used.',
      });
    }

    // Automatically generate Delivery Pass token (or reuse if somehow already created)
    let deliveryQrRecord = await QrToken.findOne({
      task: task._id,
      purpose: 'DELIVERY',
      status: 'ACTIVE',
      expiresAt: { $gt: now },
    });

    let deliveryRawToken;
    let passId;
    if (!deliveryQrRecord) {
      deliveryRawToken = crypto.randomBytes(32).toString('hex');
      passId = generatePassId('BS-DP');
      deliveryQrRecord = await QrToken.create({
        task: task._id,
        tokenHash: hashToken(deliveryRawToken),
        encryptedToken: encryptToken(deliveryRawToken),
        passId,
        purpose: 'DELIVERY',
        issuedTo: task.volunteer._id || task.volunteer,
        issuedAt: now,
        expiresAt: new Date(now.getTime() + 8 * 3600 * 1000), // 8 hours
      });
    } else {
      const { decryptToken } = require('../utils/qrCrypto');
      deliveryRawToken = decryptToken(deliveryQrRecord.encryptedToken);
      passId = deliveryQrRecord.passId || generatePassId('BS-DP');
    }

    // Atomically update Task to PICKED_UP
    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: task._id,
        status: { $in: ['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR'] },
      },
      {
        $set: {
          status: 'PICKED_UP',
          pickupTime: now,
          pickupVerifiedAt: now,
          pickupVerifiedBy: req.user._id,
          pickupVerificationStatus: 'VERIFIED',
          deliveryPassId: passId,
          trackingActive: true,
        },
        $push: {
          verificationAudit: {
            action: 'PICKUP_VERIFIED',
            actorId: req.user._id,
            actorRole: req.user.role,
            timestamp: now,
            notes: `Pickup QR verified by volunteer ${req.user.name}. Delivery Pass ${passId} generated.`,
          },
        },
      },
      { new: true }
    )
      .populate({ path: 'donation', populate: { path: 'donor', select: 'name phone organizationName address location' } })
      .populate({ path: 'request', populate: { path: 'recipient', select: 'name phone organizationName address location' } })
      .populate('volunteer', 'name phone email avatar');

    if (!updatedTask) {
      return res.status(409).json({
        success: false,
        code: 'ALREADY_PICKED_UP',
        message: 'Pickup has already been verified for this mission.',
      });
    }

    // Update Donation & Request
    const donation = updatedTask.donation;
    if (donation) {
      await Donation.findByIdAndUpdate(donation._id, {
        $set: { status: 'PICKED_UP' },
        $push: {
          statusHistory: {
            status: 'PICKED_UP',
            changedBy: req.user._id,
            note: `Pickup QR verified by ${req.user.name}. Food in transit.`,
            timestamp: now,
          },
        },
      });
    }

    const request = updatedTask.request;
    if (request) {
      await Request.findByIdAndUpdate(request._id, { $set: { status: 'PICKED_UP' } });
    }

    // Send Notifications (non-blocking)
    const volunteerName = updatedTask.volunteer?.name || req.user.name || 'Volunteer';
    const foodTitle = donation?.title || 'Food Donation';
    const donorId = donation?.donor?._id || donation?.donor;
    const recipientId = request?.recipient?._id || request?.recipient;

    // 1. Notify Volunteer
    createNotification({
      recipient: updatedTask.volunteer?._id || req.user._id,
      sender: req.user._id,
      title: 'Pickup Verified & Delivery Pass Ready',
      message: `Pickup verified for "${foodTitle}". Show Delivery Pass ${passId} to the NGO upon arrival.`,
      type: 'PICKUP_VERIFIED',
      relatedDonation: donation?._id,
      relatedRequest: request?._id,
      relatedTask: updatedTask._id,
    }).catch(() => {});

    // 2. Notify NGO Recipient
    if (recipientId) {
      createNotification({
        recipient: recipientId,
        sender: req.user._id,
        title: 'Food Picked Up — On the Way!',
        message: `${volunteerName} has collected "${foodTitle}" and is heading to your location.`,
        type: 'PICKED_UP',
        relatedDonation: donation?._id,
        relatedRequest: request?._id,
        relatedTask: updatedTask._id,
      }).catch(() => {});
    }

    // 3. Notify Donor
    if (donorId) {
      createNotification({
        recipient: donorId,
        sender: req.user._id,
        title: 'Food Handover Confirmed',
        message: `${volunteerName} verified pickup of "${foodTitle}". Thank you for your generosity!`,
        type: 'PICKED_UP',
        relatedDonation: donation?._id,
        relatedRequest: request?._id,
        relatedTask: updatedTask._id,
      }).catch(() => {});
    }

    const deliveryPass = buildDeliveryPassResponse(updatedTask, deliveryQrRecord, deliveryRawToken);

    return res.status(200).json({
      success: true,
      message: 'Pickup verified successfully. Delivery pass generated.',
      task: updatedTask,
      deliveryPass,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    NGO scans Volunteer's Delivery Pass QR code to verify delivery
// @route   POST /api/qr/delivery/verify
// @access  Private (Recipient, Admin)
const verifyDelivery = async (req, res, next) => {
  try {
    const { token, taskId, expectedTaskId } = req.body;

    if (!token || !taskId) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Invalid QR code. Both token and taskId are required.',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Invalid QR code.',
      });
    }

    if (expectedTaskId && expectedTaskId !== taskId) {
      return res.status(400).json({
        success: false,
        code: 'WRONG_TASK',
        message: 'This Delivery Pass does not match the selected request.',
      });
    }

    const task = await Task.findById(taskId)
      .populate({ path: 'donation', populate: { path: 'donor', select: 'name phone organizationName avatar location' } })
      .populate({ path: 'request', populate: { path: 'recipient', select: 'name phone organizationName avatar location' } })
      .populate('volunteer', 'name phone email avatar');

    if (!task) {
      return res.status(404).json({
        success: false,
        code: 'TASK_NOT_FOUND',
        message: 'Delivery mission not found.',
      });
    }

    // Role check: must be assigned recipient NGO or admin
    const recipientId =
      task.request?.recipient?._id?.toString() || task.request?.recipient?.toString();
    if (recipientId !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        code: 'UNAUTHORIZED_NGO',
        message: 'Unauthorized. Only the assigned NGO can verify this delivery.',
      });
    }

    if (task.status === 'DELIVERED') {
      return res.status(409).json({
        success: false,
        code: 'ALREADY_DELIVERED',
        message: 'This delivery has already been verified and completed.',
      });
    }

    if (task.status === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        code: 'TASK_CANCELLED',
        message: 'This mission has been cancelled.',
      });
    }

    if (
      task.pickupVerificationStatus !== 'VERIFIED' ||
      !['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(task.status)
    ) {
      return res.status(400).json({
        success: false,
        code: 'PICKUP_NOT_VERIFIED',
        message: 'Cannot verify delivery before pickup has been verified.',
      });
    }

    const tHash = hashToken(token);
    const qrRecord = await QrToken.findOne({
      task: taskId,
      tokenHash: tHash,
    });

    if (!qrRecord) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Invalid QR code.',
      });
    }

    if (qrRecord.purpose !== 'DELIVERY') {
      return res.status(400).json({
        success: false,
        code: 'WRONG_PURPOSE',
        message: 'Invalid QR code. Expected a Volunteer Delivery Pass.',
      });
    }

    if (qrRecord.status === 'USED') {
      return res.status(409).json({
        success: false,
        code: 'QR_ALREADY_USED',
        message: 'QR already used.',
      });
    }

    if (qrRecord.status === 'REVOKED') {
      return res.status(400).json({
        success: false,
        code: 'QR_REVOKED',
        message: 'This Delivery Pass has been revoked.',
      });
    }

    if (qrRecord.status === 'EXPIRED' || (qrRecord.expiresAt && new Date() > qrRecord.expiresAt)) {
      if (qrRecord.status !== 'EXPIRED') {
        qrRecord.status = 'EXPIRED';
        await qrRecord.save();
      }
      return res.status(400).json({
        success: false,
        code: 'QR_EXPIRED',
        message: 'QR code expired.',
      });
    }

    const now = new Date();

    // Atomic single-use claim on the delivery QR token
    const consumedQr = await QrToken.findOneAndUpdate(
      { _id: qrRecord._id, status: 'ACTIVE' },
      { $set: { status: 'USED', usedAt: now, usedBy: req.user._id } },
      { new: true }
    );

    if (!consumedQr) {
      return res.status(409).json({
        success: false,
        code: 'QR_ALREADY_USED',
        message: 'QR already used.',
      });
    }

    const dist =
      task.actualDistance ||
      computeDistanceKm(
        task.pickupCoordinates || task.donation?.location?.coordinates,
        task.deliveryCoordinates || task.request?.recipient?.location?.coordinates
      ) ||
      '';

    // Atomically mark Task as DELIVERED and stop live tracking
    const updatedTask = await Task.findOneAndUpdate(
      { _id: task._id, status: { $ne: 'DELIVERED' } },
      {
        $set: {
          status: 'DELIVERED',
          deliveredTime: now,
          deliveredAt: now,
          deliveryVerifiedBy: req.user._id,
          deliveryVerificationStatus: 'VERIFIED',
          trackingActive: false,
          impactRecorded: true,
          ...(dist ? { actualDistance: dist } : {}),
        },
        $push: {
          verificationAudit: {
            action: 'DELIVERY_VERIFIED',
            actorId: req.user._id,
            actorRole: req.user.role,
            timestamp: now,
            notes: `Delivery Pass verified by NGO ${req.user.organizationName || req.user.name} via QR scan`,
          },
        },
      },
      { new: true }
    )
      .populate({ path: 'donation', populate: { path: 'donor', select: 'name phone organizationName avatar' } })
      .populate({ path: 'request', populate: { path: 'recipient', select: 'name phone organizationName avatar' } })
      .populate('volunteer', 'name phone email avatar');

    if (!updatedTask) {
      return res.status(409).json({
        success: false,
        code: 'ALREADY_DELIVERED',
        message: 'This delivery has already been verified and completed.',
      });
    }

    // Update Donation & Request
    const donation = updatedTask.donation;
    if (donation) {
      await Donation.findByIdAndUpdate(donation._id, {
        $set: { status: 'DELIVERED' },
        $push: {
          statusHistory: {
            status: 'DELIVERED',
            changedBy: req.user._id,
            note: `Food safely delivered to ${req.user.organizationName || req.user.name}`,
            timestamp: now,
          },
        },
      });
    }

    const request = updatedTask.request;
    if (request) {
      await Request.findByIdAndUpdate(request._id, { $set: { status: 'DELIVERED' } });
    }

    // Notifications (non-blocking)
    const volunteerName = updatedTask.volunteer?.name || 'Volunteer';
    const foodTitle = donation?.title || 'Food Donation';
    const servings = donation?.peopleServed || 15;
    const volunteerId = updatedTask.volunteer?._id || updatedTask.volunteer;

    if (volunteerId) {
      createNotification({
        recipient: volunteerId,
        sender: req.user._id,
        title: 'Mission Completed! 🎉',
        message: `Your delivery of "${foodTitle}" was verified by NGO. You nourished ~${servings} people!`,
        type: 'DELIVERED',
        relatedDonation: donation?._id,
        relatedRequest: request?._id,
        relatedTask: updatedTask._id,
      }).catch(() => {});
    }

    if (donation?.donor) {
      createNotification({
        recipient: donation.donor._id || donation.donor,
        sender: req.user._id,
        title: 'Donation Delivered to Community ❤️',
        message: `Your donation "${foodTitle}" was safely delivered to ${req.user.organizationName || req.user.name}.`,
        type: 'DELIVERED',
        relatedDonation: donation?._id,
        relatedRequest: request?._id,
        relatedTask: updatedTask._id,
      }).catch(() => {});
    }

    createNotification({
      recipient: req.user._id,
      sender: req.user._id,
      title: 'Delivery Confirmed 🍽️',
      message: `Received "${foodTitle}" from ${volunteerName}. Mission completed.`,
      type: 'DELIVERED',
      relatedDonation: donation?._id,
      relatedRequest: request?._id,
      relatedTask: updatedTask._id,
    }).catch(() => {});

    return res.status(200).json({
      success: true,
      message: 'Delivery verified successfully.',
      task: updatedTask,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get task verification status
// @route   GET /api/qr/tasks/:id/status
// @access  Private (Authorized participants only)
const getTaskVerificationStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

    const task = await Task.findById(id)
      .populate({ path: 'donation', select: 'donor title' })
      .populate({ path: 'request', select: 'recipient' })
      .select(
        'status pickupVerificationStatus deliveryVerificationStatus pickupTime pickupVerifiedAt deliveredTime deliveredAt deliveryPassId trackingActive volunteer donation request'
      );

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const userId = req.user._id.toString();
    const volId = task.volunteer?.toString();
    const donorId = task.donation?.donor?.toString();
    const recipId = task.request?.recipient?.toString();

    if (![volId, donorId, recipId].includes(userId) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized.' });
    }

    res.status(200).json({
      success: true,
      status: task.status,
      pickupVerificationStatus: task.pickupVerificationStatus,
      deliveryVerificationStatus: task.deliveryVerificationStatus,
      pickupTime: task.pickupTime,
      pickupVerifiedAt: task.pickupVerifiedAt,
      deliveredTime: task.deliveredTime,
      deliveredAt: task.deliveredAt,
      deliveryPassId: task.deliveryPassId,
      trackingActive: task.trackingActive,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Regenerate an expired/active QR token (only for donor PICKUP or volunteer DELIVERY)
// @route   POST /api/qr/tasks/:id/regenerate
// @access  Private
const regenerateToken = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { purpose } = req.body;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

    if (!['PICKUP', 'DELIVERY'].includes(purpose)) {
      return res.status(400).json({ success: false, message: 'Purpose must be PICKUP or DELIVERY.' });
    }

    const task = await Task.findById(id)
      .populate({ path: 'donation', populate: { path: 'donor' } })
      .populate({ path: 'request', populate: { path: 'recipient' } })
      .populate('volunteer');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const donorId = task.donation?.donor?._id?.toString() || task.donation?.donor?.toString();
    const volunteerId = task.volunteer?._id?.toString() || task.volunteer?.toString();
    const userId = req.user._id.toString();

    if (purpose === 'PICKUP' && donorId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only the donor can regenerate the pickup QR.' });
    }
    if (purpose === 'DELIVERY' && volunteerId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only the assigned volunteer can regenerate the delivery QR.' });
    }

    await QrToken.updateMany(
      { task: task._id, purpose, status: 'ACTIVE' },
      { $set: { status: 'REVOKED' } }
    );

    const now = new Date();
    const rawToken = crypto.randomBytes(32).toString('hex');
    const expireHours = purpose === 'PICKUP' ? 4 : 8;
    const passId = purpose === 'DELIVERY' ? generatePassId('BS-DP') : generatePassId('BS-PK');

    const qrRecord = await QrToken.create({
      task: task._id,
      tokenHash: hashToken(rawToken),
      encryptedToken: encryptToken(rawToken),
      passId,
      purpose,
      issuedTo: req.user._id,
      issuedAt: now,
      expiresAt: new Date(now.getTime() + expireHours * 3600 * 1000),
    });

    if (purpose === 'DELIVERY') {
      task.deliveryPassId = passId;
      await task.save();
    }

    const donationId = task.donation?._id?.toString() || task.donation?.toString();
    const qrPayload = JSON.stringify({
      bhojanSevaPass: true,
      passId,
      taskId: task._id.toString(),
      donationId,
      purpose,
      token: rawToken,
      timestamp: now.getTime(),
    });

    return res.status(200).json({
      success: true,
      message: `${purpose} QR token regenerated successfully.`,
      purpose,
      passId,
      token: rawToken,
      qrPayload,
      expiresAt: qrRecord.expiresAt,
      task,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Donor generates or retrieves active Pickup QR
// @route   POST /api/qr/tasks/:taskId/pickup/generate (also GET /api/qr/tasks/:taskId/pickup)
// @access  Private (Donor of donation, Admin)
const generatePickupQr = async (req, res, next) => {
  try {
    const taskId = req.params.taskId || req.params.id;
    if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

    const task = await Task.findById(taskId)
      .populate({ path: 'donation', populate: { path: 'donor', select: 'name phone organizationName' } })
      .populate({ path: 'request', populate: { path: 'recipient', select: 'name phone organizationName' } })
      .populate('volunteer', 'name phone email avatar');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    // Verify requesting user is the donor of this donation or admin
    const donorId = task.donation?.donor?._id?.toString() || task.donation?.donor?.toString();
    if (donorId !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized. Only the donor of this donation can generate this Pickup QR.',
      });
    }

    if (!['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR'].includes(task.status)) {
      return res.status(400).json({
        success: false,
        message: `Pickup QR is not available in current task status: ${task.status}.`,
      });
    }

    // Reuse existing active valid token without rotating
    const now = new Date();
    let qrRecord = await QrToken.findOne({
      task: task._id,
      purpose: 'PICKUP',
      status: 'ACTIVE',
      expiresAt: { $gt: now },
    });

    let rawToken = qrRecord?.encryptedToken ? decryptToken(qrRecord.encryptedToken) : null;
    if (!qrRecord || !rawToken) {
      if (qrRecord) {
        qrRecord.status = 'REVOKED';
        await qrRecord.save();
      }
      rawToken = crypto.randomBytes(32).toString('hex');
      const passId = generatePassId('BS-PK');
      qrRecord = await QrToken.create({
        task: task._id,
        donation: task.donation?._id || null,
        request: task.request?._id || null,
        tokenHash: hashToken(rawToken),
        encryptedToken: encryptToken(rawToken),
        passId,
        purpose: 'PICKUP',
        issuedTo: req.user._id,
        issuedAt: now,
        expiresAt: new Date(now.getTime() + 4 * 3600 * 1000), // 4 hours
      });
    }

    const donationId = task.donation?._id?.toString() || task.donation?.toString();
    const requestId = task.request?._id?.toString() || task.request?.toString();
    const volunteerId = task.volunteer?._id?.toString() || task.volunteer?.toString() || null;

    const qrPayload = JSON.stringify({
      bhojanSevaPass: true,
      passId: qrRecord.passId || null,
      taskId: task._id.toString(),
      donationId,
      requestId,
      volunteerId,
      action: 'PICKUP',
      purpose: 'PICKUP',
      token: rawToken,
      timestamp: qrRecord.issuedAt ? new Date(qrRecord.issuedAt).getTime() : now.getTime(),
    });

    return res.status(200).json({
      success: true,
      purpose: 'PICKUP',
      passId: qrRecord.passId || null,
      token: rawToken,
      qrPayload,
      expiresAt: qrRecord.expiresAt,
      task,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Volunteer retrieves active Delivery Pass QR
// @route   GET /api/qr/tasks/:taskId/delivery
// @access  Private (Assigned volunteer, Admin)
const getDeliveryQr = async (req, res, next) => {
  try {
    const taskId = req.params.taskId || req.params.id;
    if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

    const task = await Task.findById(taskId)
      .populate({ path: 'donation', populate: { path: 'donor', select: 'name phone organizationName' } })
      .populate({ path: 'request', populate: { path: 'recipient', select: 'name phone organizationName' } })
      .populate('volunteer', 'name phone email avatar');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const volunteerId = task.volunteer?._id?.toString() || task.volunteer?.toString();
    if (volunteerId !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized. You are not assigned to this mission.',
      });
    }

    if (!['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(task.status)) {
      return res.status(400).json({
        success: false,
        message: `Delivery QR is only available after pickup verification. Current status: ${task.status}.`,
      });
    }

    if (task.pickupVerificationStatus !== 'VERIFIED') {
      return res.status(400).json({
        success: false,
        message: 'Pickup must be verified by the donor before delivery QR is available.',
      });
    }

    const now = new Date();
    let qrRecord = await QrToken.findOne({
      task: task._id,
      purpose: 'DELIVERY',
      status: 'ACTIVE',
      expiresAt: { $gt: now },
    });

    let rawToken = qrRecord?.encryptedToken ? decryptToken(qrRecord.encryptedToken) : null;
    if (!qrRecord || !rawToken) {
      if (qrRecord) {
        qrRecord.status = 'REVOKED';
        await qrRecord.save();
      }
      rawToken = crypto.randomBytes(32).toString('hex');
      const passId = task.deliveryPassId || generatePassId('BS-DP');
      qrRecord = await QrToken.create({
        task: task._id,
        donation: task.donation?._id || null,
        request: task.request?._id || null,
        tokenHash: hashToken(rawToken),
        encryptedToken: encryptToken(rawToken),
        passId,
        purpose: 'DELIVERY',
        issuedTo: req.user._id,
        issuedAt: now,
        expiresAt: new Date(now.getTime() + 8 * 3600 * 1000), // 8 hours
      });
      if (!task.deliveryPassId) {
        task.deliveryPassId = passId;
        await task.save();
      }
    }

    const passId = qrRecord.passId || task.deliveryPassId || generatePassId('BS-DP');
    const donationId = task.donation?._id?.toString() || task.donation?.toString();

    const qrPayload = JSON.stringify({
      bhojanSevaPass: true,
      passId,
      taskId: task._id.toString(),
      donationId,
      action: 'DELIVERY',
      purpose: 'DELIVERY',
      token: rawToken,
      volunteerId: req.user._id.toString(),
      timestamp: qrRecord.issuedAt ? new Date(qrRecord.issuedAt).getTime() : now.getTime(),
    });

    const deliveryPass = buildDeliveryPassResponse(task, qrRecord, rawToken);

    return res.status(200).json({
      success: true,
      purpose: 'DELIVERY',
      passId,
      token: rawToken,
      qrPayload,
      expiresAt: qrRecord.expiresAt,
      deliveryPass,
      task,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate or retrieve active Volunteer Identity QR token
// @route   GET /api/qr/volunteer-id (also POST /api/qr/volunteer-id/generate)
// @access  Private (Volunteer, Admin)
const getVolunteerIdQr = async (req, res, next) => {
  try {
    if (req.user.role !== 'volunteer' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only volunteers can generate a Volunteer Identity QR.',
      });
    }

    const now = new Date();
    // Look for active existing token
    let qrRecord = await QrToken.findOne({
      issuedTo: req.user._id,
      purpose: 'VOLUNTEER_ID',
      status: 'ACTIVE',
      expiresAt: { $gt: now },
    });

    let rawToken = qrRecord?.encryptedToken ? decryptToken(qrRecord.encryptedToken) : null;
    if (!qrRecord || !rawToken) {
      if (qrRecord) {
        qrRecord.status = 'REVOKED';
        await qrRecord.save();
      }
      rawToken = crypto.randomBytes(32).toString('hex');
      const passId = generatePassId('BS-VOL');
      qrRecord = await QrToken.create({
        issuedTo: req.user._id,
        tokenHash: hashToken(rawToken),
        encryptedToken: encryptToken(rawToken),
        passId,
        purpose: 'VOLUNTEER_ID',
        issuedAt: now,
        expiresAt: new Date(now.getTime() + 24 * 3600 * 1000), // 24 hours
      });
    }

    // Public QR payload - NEVER contains private credentials, JWT or passwords
    const qrPayload = JSON.stringify({
      bhojanSevaPass: true,
      passId: qrRecord.passId,
      purpose: 'VOLUNTEER_ID',
      token: rawToken,
      volunteerId: req.user._id.toString(),
      volunteerName: req.user.name,
      timestamp: qrRecord.issuedAt ? new Date(qrRecord.issuedAt).getTime() : now.getTime(),
    });

    return res.status(200).json({
      success: true,
      purpose: 'VOLUNTEER_ID',
      passId: qrRecord.passId,
      token: rawToken,
      qrPayload,
      expiresAt: qrRecord.expiresAt,
      volunteer: {
        _id: req.user._id,
        name: req.user.name,
        avatar: req.user.avatar || '',
        isVerified: req.user.isVerified !== false,
        publicId: `BS-VOL-${req.user._id.toString().slice(-6).toUpperCase()}`,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Revoke and rotate Volunteer Identity QR token
// @route   POST /api/qr/volunteer-id/revoke
// @access  Private (Volunteer, Admin)
const revokeVolunteerIdQr = async (req, res, next) => {
  try {
    await QrToken.updateMany(
      { issuedTo: req.user._id, purpose: 'VOLUNTEER_ID', status: 'ACTIVE' },
      { $set: { status: 'REVOKED' } }
    );
    return res.status(200).json({
      success: true,
      message: 'Volunteer Identity QR token revoked successfully. A new token will be generated on next request.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Volunteer Identity QR token (by Donor, Recipient NGO, or Admin)
// @route   POST /api/qr/volunteer-id/verify
// @access  Private (Donor, Recipient NGO, Admin)
const verifyVolunteerId = async (req, res, next) => {
  try {
    const { token, volunteerId, taskId } = req.body;

    if (!token) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Invalid QR code. Token is required.',
      });
    }

    // Role check: Only donor, recipient, admin can verify volunteer identity
    if (!['donor', 'recipient', 'admin'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'UNAUTHORIZED_ROLE',
        message: 'Only Donors and NGOs can verify a Volunteer Identity QR.',
      });
    }

    const tHash = hashToken(token);
    const qrRecord = await QrToken.findOne({
      tokenHash: tHash,
      purpose: 'VOLUNTEER_ID',
    }).populate('issuedTo', 'name avatar isVerified isActive role');

    if (!qrRecord) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_QR',
        message: 'Invalid Volunteer ID QR code.',
      });
    }

    if (qrRecord.purpose !== 'VOLUNTEER_ID') {
      return res.status(400).json({
        success: false,
        code: 'WRONG_PURPOSE',
        message: 'Invalid QR code. Expected a Volunteer Identity QR.',
      });
    }

    if (qrRecord.status === 'REVOKED') {
      return res.status(400).json({
        success: false,
        code: 'QR_REVOKED',
        message: 'This Volunteer Identity QR has been revoked by the volunteer.',
      });
    }

    if (qrRecord.status === 'EXPIRED' || (qrRecord.expiresAt && new Date() > qrRecord.expiresAt)) {
      if (qrRecord.status !== 'EXPIRED') {
        qrRecord.status = 'EXPIRED';
        await qrRecord.save();
      }
      return res.status(400).json({
        success: false,
        code: 'QR_EXPIRED',
        message: 'This Volunteer Identity QR has expired.',
      });
    }

    const volunteer = qrRecord.issuedTo;
    if (!volunteer || volunteer.role !== 'volunteer') {
      return res.status(404).json({
        success: false,
        code: 'VOLUNTEER_NOT_FOUND',
        message: 'Volunteer account not found.',
      });
    }

    // Optional check: find any active task linking this volunteer to the current scanning user
    let activeMission = null;
    if (req.user.role === 'donor') {
      const activeTask = await Task.findOne({
        volunteer: volunteer._id,
        status: { $in: ['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR', 'PICKED_UP', 'IN_TRANSIT'] },
      })
        .populate({ path: 'donation', match: { donor: req.user._id }, select: 'title' })
        .select('_id status donation pickupAddress');

      if (activeTask && activeTask.donation) {
        activeMission = {
          taskId: activeTask._id,
          title: activeTask.donation.title,
          status: activeTask.status,
          roleMatch: 'Assigned to your food donation pickup',
        };
      }
    } else if (req.user.role === 'recipient') {
      const activeTask = await Task.findOne({
        volunteer: volunteer._id,
        status: { $in: ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'] },
      })
        .populate({ path: 'request', match: { recipient: req.user._id }, select: 'status' })
        .populate({ path: 'donation', select: 'title' })
        .select('_id status donation request deliveryAddress');

      if (activeTask && activeTask.request) {
        activeMission = {
          taskId: activeTask._id,
          title: activeTask.donation?.title || 'Food delivery',
          status: activeTask.status,
          roleMatch: 'Assigned to your food collection delivery',
        };
      }
    }

    // Identity verification DOES NOT modify any task status, pickup or delivery!
    return res.status(200).json({
      success: true,
      verified: true,
      purpose: 'VOLUNTEER_ID',
      message: 'Volunteer identity verified successfully.',
      volunteer: {
        _id: volunteer._id,
        name: volunteer.name,
        avatar: volunteer.avatar || '',
        isVerified: volunteer.isVerified !== false,
        isActive: volunteer.isActive !== false,
        publicId: `BS-VOL-${volunteer._id.toString().slice(-6).toUpperCase()}`,
        activeMission,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  verifyPickup,
  verifyDelivery,
  getTaskVerificationStatus,
  regenerateToken,
  generatePickupQr,
  getDeliveryQr,
  getVolunteerIdQr,
  revokeVolunteerIdQr,
  verifyVolunteerId,
};
