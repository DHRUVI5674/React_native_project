const crypto = require('crypto');
const Task = require('../models/Task');
const Donation = require('../models/Donation');
const Request = require('../models/Request');
const QrToken = require('../models/QrToken');
const { createNotification } = require('../utils/notificationHelper');

// Helper to hash token
const hashToken = (token) => {
  return crypto.createHash('sha256').update(token.trim()).digest('hex');
};

// @desc    Donor verifies volunteer pickup QR code
// @route   POST /api/qr/pickup/verify
// @access  Private (Donor, Admin)
const verifyPickup = async (req, res, next) => {
  try {
    const { token, taskId } = req.body;

    if (!token || !taskId) {
      return res.status(400).json({
        success: false,
        message: 'Both token and taskId are required for pickup verification.',
      });
    }

    const task = await Task.findById(taskId)
      .populate({ path: 'donation', populate: { path: 'donor' } })
      .populate({ path: 'request', populate: { path: 'recipient' } })
      .populate('volunteer');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Delivery task not found.' });
    }

    // Role verification: user must be the donor or admin
    const donorId = task.donation?.donor?._id?.toString() || task.donation?.donor?.toString();
    if (donorId !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized. Only the food donor can verify this pickup QR.',
      });
    }

    // Donor can verify pickup when task is in an appropriate pre-pickup state
    if (!['ASSIGNED', 'ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR'].includes(task.status)) {
      return res.status(400).json({
        success: false,
        message: 'This food pickup has already been verified.',
      });
    }

    const tHash = hashToken(token);
    const qrRecord = await QrToken.findOne({
      task: taskId,
      tokenHash: tHash,
      purpose: 'PICKUP',
    });

    if (!qrRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid pickup pass. Token does not match this mission.',
      });
    }

    if (qrRecord.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'This pickup pass has already been used or revoked.',
      });
    }

    if (qrRecord.expiresAt && new Date() > qrRecord.expiresAt) {
      qrRecord.status = 'EXPIRED';
      await qrRecord.save();
      return res.status(400).json({
        success: false,
        message: 'This pickup pass has expired. Please ask volunteer to refresh their pass.',
      });
    }

    // Mark QR token as used
    qrRecord.status = 'USED';
    qrRecord.usedAt = new Date();
    qrRecord.usedBy = req.user._id;
    await qrRecord.save();

    // Update Task - transition to PICKED_UP then IN_TRANSIT (auto-advance after QR verification)
    const now = new Date();
    task.status = 'PICKED_UP';
    task.pickupTime = now;
    task.pickupVerifiedAt = now;
    task.pickupVerificationStatus = 'VERIFIED';
    task.verificationAudit.push({
      action: 'PICKUP_VERIFIED',
      actorId: req.user._id,
      actorRole: req.user.role,
      timestamp: now,
      notes: `Verified by donor ${req.user.name} via QR scan`,
    });
    await task.save();

    // Update Donation
    const donation = task.donation;
    if (donation) {
      donation.status = 'PICKED_UP';
      donation.statusHistory.push({
        status: 'PICKED_UP',
        changedBy: req.user._id,
        note: `Pickup verified by donor ${req.user.name}. In transit.`,
        timestamp: now,
      });
      await donation.save();
    }

    // Update Request
    const request = task.request;
    if (request) {
      request.status = 'PICKED_UP';
      await request.save();
    }

    // Automatically generate delivery token for volunteer
    const deliveryRawToken = crypto.randomBytes(32).toString('hex');
    const deliveryHash = hashToken(deliveryRawToken);
    await QrToken.create({
      task: task._id,
      tokenHash: deliveryHash,
      purpose: 'DELIVERY',
      issuedTo: task.volunteer._id || task.volunteer,
      expiresAt: new Date(Date.now() + 6 * 3600 * 1000), // 6 hours
    });

    // Send notifications
    const volunteerName = task.volunteer?.name || 'Volunteer';
    const foodTitle = donation?.title || 'Food Donation';

    // 1. Notify Volunteer
    await createNotification({
      recipient: task.volunteer._id || task.volunteer,
      sender: req.user._id,
      title: 'Pickup Verified Successfully! 🚚',
      message: `Donor has verified your pickup for "${foodTitle}". Your Delivery Pass is now active.`,
      type: 'PICKUP_VERIFIED',
      relatedDonation: donation?._id,
      relatedRequest: request?._id,
    });

    // 2. Notify NGO Recipient
    if (request?.recipient) {
      await createNotification({
        recipient: request.recipient._id || request.recipient,
        sender: req.user._id,
        title: 'Food Picked Up — On the Way!',
        message: `${volunteerName} has collected "${foodTitle}" from donor and is heading your way.`,
        type: 'PICKED_UP',
        relatedDonation: donation?._id,
        relatedRequest: request?._id,
      });
    }

    // 3. Notify Donor
    await createNotification({
      recipient: req.user._id,
      sender: req.user._id,
      title: 'Food Handover Confirmed',
      message: `You successfully handed over "${foodTitle}" to ${volunteerName}. Thank you!`,
      type: 'PICKUP_VERIFIED',
      relatedDonation: donation?._id,
      relatedRequest: request?._id,
    });

    res.status(200).json({
      success: true,
      message: 'Pickup Verified Successfully! Thank you for confirming food collection.',
      task,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    NGO verifies volunteer delivery QR code
// @route   POST /api/qr/delivery/verify
// @access  Private (Recipient, Admin)
const verifyDelivery = async (req, res, next) => {
  try {
    const { token, taskId } = req.body;

    if (!token || !taskId) {
      return res.status(400).json({
        success: false,
        message: 'Both token and taskId are required for delivery verification.',
      });
    }

    const task = await Task.findById(taskId)
      .populate({ path: 'donation', populate: { path: 'donor' } })
      .populate({ path: 'request', populate: { path: 'recipient' } })
      .populate('volunteer');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Delivery task not found.' });
    }

    // Role check: must be recipient NGO or admin
    const recipientId =
      task.request?.recipient?._id?.toString() || task.request?.recipient?.toString();
    if (recipientId !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized. Only the recipient NGO can verify this delivery.',
      });
    }

    if (task.status === 'DELIVERED') {
      return res.status(400).json({
        success: false,
        message: 'This delivery has already been verified and completed.',
      });
    }

    if (task.pickupVerificationStatus !== 'VERIFIED') {
      return res.status(400).json({
        success: false,
        message: 'Cannot verify delivery before pickup has been verified by the donor.',
      });
    }

    const tHash = hashToken(token);
    const qrRecord = await QrToken.findOne({
      task: taskId,
      tokenHash: tHash,
      purpose: 'DELIVERY',
    });

    if (!qrRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid delivery pass. Token does not match this mission.',
      });
    }

    if (qrRecord.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'This delivery pass has already been used.',
      });
    }

    if (qrRecord.expiresAt && new Date() > qrRecord.expiresAt) {
      qrRecord.status = 'EXPIRED';
      await qrRecord.save();
      return res.status(400).json({
        success: false,
        message: 'Delivery pass has expired. Please ask volunteer to refresh pass.',
      });
    }

    // Mark delivery QR token as used
    qrRecord.status = 'USED';
    qrRecord.usedAt = new Date();
    qrRecord.usedBy = req.user._id;
    await qrRecord.save();

    // Update Task
    const now = new Date();
    task.status = 'DELIVERED';
    task.deliveredTime = now;
    task.deliveredAt = now;
    task.deliveryVerificationStatus = 'VERIFIED';
    task.verificationAudit.push({
      action: 'DELIVERY_VERIFIED',
      actorId: req.user._id,
      actorRole: req.user.role,
      timestamp: now,
      notes: `Verified by recipient NGO ${req.user.name} via QR scan`,
    });
    await task.save();

    // Update Donation
    const donation = task.donation;
    if (donation) {
      donation.status = 'DELIVERED';
      donation.statusHistory.push({
        status: 'DELIVERED',
        changedBy: req.user._id,
        note: `Food safely delivered to ${req.user.name}`,
        timestamp: now,
      });
      await donation.save();
    }

    // Update Request
    const request = task.request;
    if (request) {
      request.status = 'DELIVERED';
      await request.save();
    }

    // Notifications
    const volunteerName = task.volunteer?.name || 'Volunteer';
    const foodTitle = donation?.title || 'Food Donation';
    const servings = donation?.peopleServed || 15;

    // 1. Notify Volunteer
    await createNotification({
      recipient: task.volunteer._id || task.volunteer,
      sender: req.user._id,
      title: 'Mission Completed! 🎉',
      message: `Your food delivery for "${foodTitle}" was verified by NGO. You nourished ~${servings} people!`,
      type: 'DELIVERED',
      relatedDonation: donation?._id,
      relatedRequest: request?._id,
    });

    // 2. Notify Donor
    if (donation?.donor) {
      await createNotification({
        recipient: donation.donor._id || donation.donor,
        sender: req.user._id,
        title: 'Donation Successfully Reached Community ❤️',
        message: `Your donation "${foodTitle}" was safely handed over to ${req.user.organizationName || req.user.name}.`,
        type: 'DELIVERED',
        relatedDonation: donation?._id,
        relatedRequest: request?._id,
      });
    }

    // 3. Notify NGO Recipient
    await createNotification({
      recipient: req.user._id,
      sender: req.user._id,
      title: 'Delivery Confirmed 🍽️',
      message: `Received "${foodTitle}" from ${volunteerName}. Thank you for nourishing communities.`,
      type: 'DELIVERED',
      relatedDonation: donation?._id,
      relatedRequest: request?._id,
    });

    res.status(200).json({
      success: true,
      message: 'Delivery Completed! One more journey. Many more smiles.',
      task,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get task verification status
// @route   GET /api/qr/tasks/:id/status
// @access  Private
const getTaskVerificationStatus = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id).select(
      'status pickupVerificationStatus deliveryVerificationStatus pickupTime deliveredTime volunteer donation request'
    );

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    res.status(200).json({
      success: true,
      status: task.status,
      pickupVerificationStatus: task.pickupVerificationStatus,
      deliveryVerificationStatus: task.deliveryVerificationStatus,
      pickupTime: task.pickupTime,
      deliveredTime: task.deliveredTime,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Regenerate an expired/active QR token (only for assigned volunteer or donor)
// @route   POST /api/qr/tasks/:id/regenerate
// @access  Private
const regenerateToken = async (req, res, next) => {
  try {
    const mongoose = require('mongoose');
    const { id } = req.params;
    const { purpose } = req.body; // 'PICKUP' or 'DELIVERY'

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

    // Authorization
    const donorId = task.donation?.donor?._id?.toString() || task.donation?.donor?.toString();
    const volunteerId = task.volunteer?._id?.toString() || task.volunteer?.toString();
    const userId = req.user._id.toString();

    if (purpose === 'PICKUP' && donorId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only the donor can regenerate the pickup QR.' });
    }
    if (purpose === 'DELIVERY' && volunteerId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only the assigned volunteer can regenerate the delivery QR.' });
    }

    // Revoke existing active tokens for this purpose
    await QrToken.updateMany(
      { task: task._id, purpose, status: 'ACTIVE' },
      { $set: { status: 'REVOKED' } }
    );

    // Create new token
    const rawToken = crypto.randomBytes(32).toString('hex');
    const expireHours = purpose === 'PICKUP' ? 4 : 8;
    const qrRecord = await QrToken.create({
      task: task._id,
      tokenHash: hashToken(rawToken),
      purpose,
      issuedTo: req.user._id,
      expiresAt: new Date(Date.now() + expireHours * 3600 * 1000),
    });

    const qrPayload = JSON.stringify({
      bhojanSevaPass: true,
      taskId: task._id.toString(),
      purpose,
      token: rawToken,
      timestamp: Date.now(),
    });

    return res.status(200).json({
      success: true,
      message: `${purpose} QR token regenerated successfully.`,
      purpose,
      token: rawToken,
      qrPayload,
      expiresAt: qrRecord.expiresAt,
      task,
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
};
