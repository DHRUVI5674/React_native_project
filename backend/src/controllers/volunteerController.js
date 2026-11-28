const crypto = require('crypto');
const mongoose = require('mongoose');
const Task = require('../models/Task');
const Donation = require('../models/Donation');
const Request = require('../models/Request');
const QrToken = require('../models/QrToken');
const User = require('../models/User');
const { createNotification } = require('../utils/notificationHelper');
const { hashToken, encryptToken, decryptToken, generatePassId } = require('../utils/qrCrypto');

// @desc    Get all available delivery tasks ready for volunteers
// @route   GET /api/volunteer/available-tasks
// @access  Private (Volunteer, Admin)
const getAvailableTasks = async (req, res, next) => {
  try {
    const tasks = await Task.find({
      status: 'ASSIGNED',
      $or: [{ volunteer: null }, { volunteer: { $exists: false } }],
    })
      .populate({
        path: 'donation',
        populate: { path: 'donor', select: 'name phone organizationName address location' },
      })
      .populate({
        path: 'request',
        populate: { path: 'recipient', select: 'name phone organizationName address location' },
      })
      .sort({ createdAt: -1 });

    // Filter out orphan tasks where donation or request was deleted, or expired food
    const now = new Date();
    const validTasks = tasks.filter((t) => {
      if (!t.donation || !t.request) return false;
      if (t.donation.expiryTime && new Date(t.donation.expiryTime) < now) return false;
      return true;
    });

    res.status(200).json({
      success: true,
      count: validTasks.length,
      tasks: validTasks,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get volunteer's assigned tasks
// @route   GET /api/volunteer/my-tasks
// @access  Private (Volunteer, Admin)
const getMyTasks = async (req, res, next) => {
  try {
    const tasks = await Task.find({ volunteer: req.user._id })
      .populate({
        path: 'donation',
        populate: { path: 'donor', select: 'name phone organizationName address location' },
      })
      .populate({
        path: 'request',
        populate: { path: 'recipient', select: 'name phone organizationName address location' },
      })
      .sort({ updatedAt: -1 });

    const validTasks = tasks.filter((t) => t.donation && t.request);

    res.status(200).json({
      success: true,
      count: validTasks.length,
      tasks: validTasks,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get comprehensive task details
// @route   GET /api/volunteer/tasks/:id
// @access  Private (Volunteer, Admin)
const getTaskDetails = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!id || id === 'undefined' || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid mission ID format.',
      });
    }

    const task = await Task.findById(id)
      .populate({
        path: 'donation',
        populate: { path: 'donor', select: 'name phone organizationName address location' },
      })
      .populate({
        path: 'request',
        populate: { path: 'recipient', select: 'name phone organizationName address location' },
      })
      .populate('volunteer', 'name phone email avatar availabilityStatus');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Delivery mission not found.',
      });
    }

    // Determine authorization & claim status
    const assignedVolId = task.volunteer?._id?.toString() || task.volunteer?.toString();
    const isAssignedToMe = assignedVolId === req.user._id.toString();
    const isClaimedByOther = Boolean(assignedVolId && !isAssignedToMe && req.user.role !== 'admin');
    const isAvailableForClaim = task.status === 'ASSIGNED' && !task.volunteer;

    res.status(200).json({
      success: true,
      task,
      isAssignedToMe,
      isClaimedByOther,
      isAvailableForClaim,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Volunteer accepts an open task (Atomic Single-Claim Guarantee)
// @route   PUT /api/volunteer/tasks/:id/accept
// @access  Private (Volunteer, Admin)
const acceptTask = async (req, res, next) => {
  try {
    const taskId = req.params.id;

    // 1. Validate ObjectId
    if (!taskId || taskId === 'undefined' || !mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid mission ID format.',
      });
    }

    // 2. Validate volunteer role
    if (req.user.role !== 'volunteer' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only registered volunteers can accept delivery missions.',
      });
    }

    const now = new Date();

    // 3. ATOMIC findOneAndUpdate:
    // Only succeeds if status is 'ASSIGNED' AND volunteer is unassigned
    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: taskId,
        status: 'ASSIGNED',
        $or: [{ volunteer: null }, { volunteer: { $exists: false } }],
      },
      {
        $set: {
          volunteer: req.user._id,
          status: 'ACCEPTED',
          acceptedAt: now,
        },
        $push: {
          verificationAudit: {
            action: 'ACCEPTED',
            actorId: req.user._id,
            actorRole: 'volunteer',
            timestamp: now,
            notes: `Mission claimed and accepted by volunteer ${req.user.name}`,
          },
        },
      },
      { new: true, runValidators: true }
    )
      .populate({
        path: 'donation',
        populate: { path: 'donor', select: 'name phone organizationName address location' },
      })
      .populate({
        path: 'request',
        populate: { path: 'recipient', select: 'name phone organizationName address location' },
      })
      .populate('volunteer', 'name phone email');

    // 4. If atomic update failed, diagnose exact reason:
    if (!updatedTask) {
      const existing = await Task.findById(taskId)
        .populate({
          path: 'donation',
          populate: { path: 'donor', select: 'name phone organizationName address location' },
        })
        .populate({
          path: 'request',
          populate: { path: 'recipient', select: 'name phone organizationName address location' },
        })
        .populate('volunteer', 'name phone email');

      // 4a. Task does not exist
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Delivery mission not found. It may have been deleted.',
        });
      }

      // 4b. Idempotency: Already accepted by THIS volunteer
      const existingVolId = existing.volunteer?._id?.toString() || existing.volunteer?.toString();
      if (existingVolId === req.user._id.toString()) {
        return res.status(200).json({
          success: true,
          message: 'You have already accepted this mission.',
          task: existing,
        });
      }

      // 4c. Already completed or cancelled
      if (existing.status === 'DELIVERED') {
        return res.status(409).json({
          success: false,
          message: 'This food rescue mission has already been completed and delivered.',
        });
      }
      if (existing.status === 'CANCELLED') {
        return res.status(409).json({
          success: false,
          message: 'This mission has been cancelled.',
        });
      }

      // 4d. Claimed by another volunteer (409 Conflict)
      return res.status(409).json({
        success: false,
        message: 'This mission is no longer available. It was already claimed by another volunteer.',
      });
    }

    // 5. Update Donation and Request status safely via atomic updates
    if (updatedTask.donation) {
      const donationId = updatedTask.donation._id || updatedTask.donation;
      await Donation.findByIdAndUpdate(donationId, {
        $set: {
          status: 'ASSIGNED',
          assignedVolunteer: req.user._id,
        },
        $push: {
          statusHistory: {
            status: 'ASSIGNED',
            changedBy: req.user._id,
            note: `Volunteer ${req.user.name} accepted delivery mission`,
            timestamp: now,
          },
        },
      });
    }

    if (updatedTask.request) {
      const requestId = updatedTask.request._id || updatedTask.request;
      await Request.findByIdAndUpdate(requestId, {
        $set: {
          status: 'ASSIGNED',
          assignedVolunteer: req.user._id,
        },
      });
    }

    // 6. Send Notifications asynchronously (non-blocking)
    if (updatedTask.donation?.donor) {
      const donorId = updatedTask.donation.donor._id || updatedTask.donation.donor;
      createNotification({
        recipient: donorId,
        sender: req.user._id,
        title: 'Volunteer Assigned for Pickup',
        message: `${req.user.name} will pick up "${updatedTask.donation.title}". Open "Show Pickup QR" when they arrive.`,
        type: 'TASK_ASSIGNED',
        relatedDonation: updatedTask.donation._id,
        relatedRequest: updatedTask.request?._id,
        relatedTask: updatedTask._id,
      }).catch((e) => console.warn('Notification error (donor):', e.message));
    }

    if (updatedTask.request?.recipient) {
      const recipientId = updatedTask.request.recipient._id || updatedTask.request.recipient;
      createNotification({
        recipient: recipientId,
        sender: req.user._id,
        title: 'Volunteer Assigned to Your Delivery!',
        message: `${req.user.name} has accepted your food delivery. Phone: ${req.user.phone}`,
        type: 'TASK_ASSIGNED',
        relatedDonation: updatedTask.donation?._id,
        relatedRequest: updatedTask.request?._id,
        relatedTask: updatedTask._id,
      }).catch((e) => console.warn('Notification error (recipient):', e.message));
    }

    return res.status(200).json({
      success: true,
      message: "Mission Accepted! Someone's meal is now one step closer.",
      task: updatedTask,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get authorized Mission Pass QR code payload
// @route   GET /api/volunteer/tasks/:id/mission-pass
// @access  Private (Volunteer, Admin)
const getMissionPass = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid mission ID format.' });
    }

    const task = await Task.findById(id)
      .populate({ path: 'donation', populate: { path: 'donor' } })
      .populate({ path: 'request', populate: { path: 'recipient' } })
      .populate('volunteer');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Mission task not found.' });
    }

    const volunteerId = task.volunteer?._id?.toString() || task.volunteer?.toString();
    if (volunteerId !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized. You are not the assigned volunteer for this mission.',
      });
    }

    if (task.status === 'DELIVERED') {
      return res.status(200).json({
        success: true,
        isCompleted: true,
        message: 'This mission has already been delivered successfully!',
        task,
      });
    }

    const purpose = task.status === 'ACCEPTED' ? 'PICKUP' : 'DELIVERY';

    // Check for active token
    let qrTokenRecord = await QrToken.findOne({
      task: task._id,
      purpose,
      status: 'ACTIVE',
      expiresAt: { $gt: new Date() },
    });

    let rawToken;
    if (!qrTokenRecord) {
      rawToken = crypto.randomBytes(32).toString('hex');
      const tHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 4 * 3600 * 1000);

      qrTokenRecord = await QrToken.create({
        task: task._id,
        tokenHash: tHash,
        purpose,
        issuedTo: req.user._id,
        expiresAt,
      });
    } else {
      rawToken = crypto.randomBytes(32).toString('hex');
      qrTokenRecord.tokenHash = hashToken(rawToken);
      qrTokenRecord.expiresAt = new Date(Date.now() + 4 * 3600 * 1000);
      await qrTokenRecord.save();
    }

    const qrPayload = JSON.stringify({
      bhojanSevaPass: true,
      taskId: task._id.toString(),
      purpose,
      token: rawToken,
      volunteerId: req.user._id.toString(),
      timestamp: Date.now(),
    });

    res.status(200).json({
      success: true,
      purpose,
      token: rawToken,
      qrPayload,
      expiresAt: qrTokenRecord.expiresAt,
      task,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update volunteer live GPS location for active mission
// @route   POST /api/volunteer/tasks/:id/location
// @access  Private (Volunteer, Admin)
const updateLocation = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid mission ID format.' });
    }

    const { latitude, longitude, heading, speed } = req.body;

    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({ success: false, message: 'Latitude and longitude are required.' });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Mission task not found.' });
    }

    if (['DELIVERED', 'CANCELLED'].includes(task.status)) {
      return res.status(400).json({
        success: false,
        message: `Tracking is disabled because this mission is ${task.status.toLowerCase()}.`,
      });
    }

    const volId = task.volunteer?.toString();
    if (volId !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized.' });
    }

    task.trackingActive = true;
    task.lastKnownVolunteerLocation = {
      latitude: Number(latitude),
      longitude: Number(longitude),
      heading: heading || 0,
      speed: speed || 0,
      updatedAt: new Date(),
    };
    await task.save();

    res.status(200).json({
      success: true,
      trackingActive: task.trackingActive,
      location: task.lastKnownVolunteerLocation,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get volunteer location for active mission (Authorized mission participants only)
// @route   GET /api/volunteer/tasks/:id/location
// @access  Private (Assigned Volunteer, Donor, Assigned NGO, Admin)
const getLocation = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid mission ID format.' });
    }

    const task = await Task.findById(id)
      .populate({ path: 'donation', select: 'title donor location pickupAddress' })
      .populate({ path: 'request', select: 'recipient deliveryAddress' })
      .populate('volunteer', 'name avatar phone');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Mission not found.' });
    }

    // Strict authorization: only assigned volunteer, donor, assigned NGO, or admin
    const userId = req.user._id.toString();
    const volId = task.volunteer?._id?.toString() || task.volunteer?.toString();
    const donorId = task.donation?.donor?.toString();
    const recipientId = task.request?.recipient?.toString();

    if (![volId, donorId, recipientId].includes(userId) && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized. You cannot view location for an unrelated mission.',
      });
    }

    const loc = task.lastKnownVolunteerLocation || null;
    const isStale =
      loc?.updatedAt && Date.now() - new Date(loc.updatedAt).getTime() > 90 * 1000;

    // Calculate reliable distance/ETA to destination if coordinates exist
    let distanceKm = null;
    let etaMinutes = null;
    const isPostPickup = ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(task.status);
    const targetCoords = isPostPickup
      ? task.deliveryCoordinates
      : task.pickupCoordinates || task.donation?.location?.coordinates;

    if (
      loc?.latitude &&
      loc?.longitude &&
      Array.isArray(targetCoords) &&
      targetCoords.length === 2 &&
      (targetCoords[0] !== 0 || targetCoords[1] !== 0)
    ) {
      const [tLng, tLat] = targetCoords;
      const R = 6371;
      const dLat = ((tLat - loc.latitude) * Math.PI) / 180;
      const dLon = ((tLng - loc.longitude) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((loc.latitude * Math.PI) / 180) *
          Math.cos((tLat * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      distanceKm = Math.round(R * c * 10) / 10;
      etaMinutes = Math.max(2, Math.round((distanceKm / 20) * 60));
    }

    res.status(200).json({
      success: true,
      location: loc,
      trackingActive: Boolean(task.trackingActive && !['DELIVERED', 'CANCELLED'].includes(task.status)),
      isStale: Boolean(isStale),
      status: task.status,
      volunteer: task.volunteer
        ? {
            name: task.volunteer.name,
            avatar: task.volunteer.avatar || '',
            phone: task.volunteer.phone || '',
          }
        : null,
      pickupAddress: task.pickupAddress,
      pickupCoordinates: task.pickupCoordinates || task.donation?.location?.coordinates || null,
      deliveryAddress: task.deliveryAddress,
      deliveryCoordinates: task.deliveryCoordinates || null,
      distanceKm,
      etaMinutes,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Volunteer confirms food pickup (manual fallback or driver confirmation)
// @route   PUT /api/volunteer/tasks/:id/pickup
// @access  Private (Volunteer, Admin)
const confirmPickup = async (req, res, next) => {
  try {
    const taskId = req.params.id;
    if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid mission ID format.' });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Mission not found.' });
    }

    if (task.volunteer?.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized. You are not assigned to this mission.' });
    }

    if (task.status !== 'ACCEPTED') {
      return res.status(400).json({
        success: false,
        message: `Cannot confirm pickup. Mission is currently ${task.status}. Must be in ACCEPTED state.`,
      });
    }

    const now = new Date();
    task.status = 'PICKED_UP';
    task.pickupTime = now;
    task.pickupVerifiedAt = now;
    task.pickupVerificationStatus = 'VERIFIED';
    task.verificationAudit.push({
      action: 'PICKUP_CONFIRMED',
      actorId: req.user._id,
      actorRole: 'volunteer',
      timestamp: now,
      notes: `Food pickup confirmed by volunteer ${req.user.name}`,
    });
    await task.save();

    // Sync Donation & Request atomically
    if (task.donation) {
      await Donation.findByIdAndUpdate(task.donation, {
        $set: { status: 'PICKED_UP' },
        $push: {
          statusHistory: {
            status: 'PICKED_UP',
            changedBy: req.user._id,
            note: 'Food picked up by volunteer, in transit to recipient NGO',
            timestamp: now,
          },
        },
      });
    }
    if (task.request) {
      await Request.findByIdAndUpdate(task.request, { $set: { status: 'PICKED_UP' } });
    }

    // Generate delivery QR token for the recipient
    const rawDeliveryToken = crypto.randomBytes(32).toString('hex');
    await QrToken.create({
      task: task._id,
      tokenHash: hashToken(rawDeliveryToken),
      purpose: 'DELIVERY',
      issuedTo: req.user._id,
      expiresAt: new Date(Date.now() + 6 * 3600 * 1000),
    });

    const populated = await Task.findById(task._id)
      .populate({ path: 'donation', populate: { path: 'donor' } })
      .populate({ path: 'request', populate: { path: 'recipient' } })
      .populate('volunteer');

    res.status(200).json({
      success: true,
      message: 'Food pickup confirmed! Safe travels on your delivery route.',
      task: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Volunteer completes delivery (manual fallback or driver confirmation)
// @route   PUT /api/volunteer/tasks/:id/deliver
// @access  Private (Volunteer, Admin)
const confirmDelivery = async (req, res, next) => {
  try {
    const taskId = req.params.id;
    if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid mission ID format.' });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Mission not found.' });
    }

    if (task.volunteer?.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized. You are not assigned to this mission.' });
    }

    if (req.user.role !== 'admin' && task.deliveryVerificationStatus !== 'VERIFIED') {
      return res.status(403).json({
        success: false,
        message: 'Delivery can only be completed after the NGO scans and verifies your Delivery Pass QR.',
      });
    }

    if (!['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(task.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot complete delivery. Mission is currently ${task.status}.`,
      });
    }

    const now = new Date();
    task.status = 'DELIVERED';
    task.deliveredTime = now;
    task.deliveredAt = now;
    task.trackingActive = false;
    task.impactRecorded = true;
    task.deliveryVerificationStatus = 'VERIFIED';
    task.verificationAudit.push({
      action: 'DELIVERY_COMPLETED',
      actorId: req.user._id,
      actorRole: 'volunteer',
      timestamp: now,
      notes: `Delivery completed by volunteer ${req.user.name}`,
    });
    await task.save();

    // Sync Donation & Request atomically
    if (task.donation) {
      await Donation.findByIdAndUpdate(task.donation, {
        $set: { status: 'DELIVERED' },
        $push: {
          statusHistory: {
            status: 'DELIVERED',
            changedBy: req.user._id,
            note: 'Food successfully delivered to recipient by volunteer',
            timestamp: now,
          },
        },
      });
    }
    if (task.request) {
      await Request.findByIdAndUpdate(task.request, { $set: { status: 'DELIVERED' } });
    }

    const populated = await Task.findById(task._id)
      .populate({ path: 'donation', populate: { path: 'donor' } })
      .populate({ path: 'request', populate: { path: 'recipient' } })
      .populate('volunteer');

    res.status(200).json({
      success: true,
      message: 'Delivery confirmed! Thank you for sharing happiness and serving humanity.',
      task: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Volunteer releases/cancels accepted mission before pickup
// @route   PUT /api/volunteer/tasks/:id/cancel
// @access  Private (Volunteer, Admin)
const cancelTask = async (req, res, next) => {
  try {
    const taskId = req.params.id;
    const { reason } = req.body;

    if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid mission ID format.' });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Mission not found.' });
    }

    if (task.volunteer?.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized. You are not assigned to this mission.' });
    }

    if (task.status === 'DELIVERED') {
      return res.status(400).json({ success: false, message: 'Cannot cancel a delivered mission.' });
    }

    const now = new Date();
    // Release the task back to ASSIGNED so another volunteer can claim it
    task.status = 'ASSIGNED';
    task.volunteer = null;
    task.trackingActive = false;
    task.verificationAudit.push({
      action: 'RELEASED',
      actorId: req.user._id,
      actorRole: 'volunteer',
      timestamp: now,
      notes: `Released by volunteer: ${reason || 'Volunteer unable to complete'}`,
    });
    await task.save();

    // Reset donation and request
    if (task.donation) {
      await Donation.findByIdAndUpdate(task.donation, {
        $set: { status: 'ACCEPTED', assignedVolunteer: null },
      });
    }
    if (task.request) {
      await Request.findByIdAndUpdate(task.request, {
        $set: { status: 'ACCEPTED', assignedVolunteer: null },
      });
    }

    // Revoke any active QR tokens
    await QrToken.updateMany(
      { task: task._id, status: 'ACTIVE' },
      { $set: { status: 'REVOKED' } }
    );

    res.status(200).json({
      success: true,
      message: 'Mission released. It is now open for other volunteers.',
      task,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get volunteer delivery history
// @route   GET /api/volunteer/history
// @access  Private (Volunteer, Admin)
const getVolunteerHistory = async (req, res, next) => {
  try {
    const volunteerId = req.user._id;

    const history = await Task.find({
      volunteer: volunteerId,
      status: { $in: ['DELIVERED', 'CANCELLED'] },
    })
      .populate({
        path: 'donation',
        populate: { path: 'donor', select: 'name organizationName address' },
      })
      .populate({
        path: 'request',
        populate: { path: 'recipient', select: 'name organizationName address' },
      })
      .sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      count: history.length,
      history,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get volunteer achievements based on actual DB records
// @route   GET /api/volunteer/achievements
// @access  Private (Volunteer, Admin)
const getVolunteerAchievements = async (req, res, next) => {
  try {
    const volunteerId = req.user._id;

    const completedTasks = await Task.find({
      volunteer: volunteerId,
      status: 'DELIVERED',
    }).populate('donation');

    const totalCompleted = completedTasks.length;
    const totalMeals = completedTasks.reduce(
      (sum, t) => sum + (t.donation?.peopleServed || 15),
      0
    );

    const achievementsList = [
      {
        id: 'first_rescue',
        title: 'First Food Rescue',
        desc: 'Completed your first verified surplus meal delivery.',
        target: 1,
        progress: totalCompleted,
        unlocked: totalCompleted >= 1,
      },
      {
        id: 'five_missions',
        title: '5 Successful Deliveries',
        desc: 'Delivered 5 food rescue missions to local shelters.',
        target: 5,
        progress: totalCompleted,
        unlocked: totalCompleted >= 5,
      },
      {
        id: 'ten_missions',
        title: '10 Successful Deliveries',
        desc: 'Consistent community food guardian with 10 missions.',
        target: 10,
        progress: totalCompleted,
        unlocked: totalCompleted >= 10,
      },
      {
        id: 'fifty_meals',
        title: '50 Meals Shared',
        desc: 'Fed 50+ individuals through verified deliveries.',
        target: 50,
        progress: totalMeals,
        unlocked: totalMeals >= 50,
      },
      {
        id: 'hundred_meals',
        title: '100 Meals Shared',
        desc: 'Rescued and distributed 100+ fresh meals.',
        target: 100,
        progress: totalMeals,
        unlocked: totalMeals >= 100,
      },
      {
        id: 'community_hero',
        title: 'Community Hero',
        desc: 'Reached legendary status with 25+ completed food rescue missions.',
        target: 25,
        progress: totalCompleted,
        unlocked: totalCompleted >= 25,
      },
    ];

    res.status(200).json({
      success: true,
      stats: {
        totalCompleted,
        totalMeals,
      },
      achievements: achievementsList,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get verified volunteer community leaderboard
// @route   GET /api/volunteer/leaderboard
// @access  Private (Volunteer, Admin)
const getVolunteerLeaderboard = async (req, res, next) => {
  try {
    const aggregate = await Task.aggregate([
      { $match: { status: 'DELIVERED', volunteer: { $ne: null } } },
      {
        $group: {
          _id: '$volunteer',
          completedCount: { $sum: 1 },
          lastDelivered: { $max: '$deliveredTime' },
        },
      },
      { $sort: { completedCount: -1 } },
      { $limit: 20 },
    ]);

    const userIds = aggregate.map((a) => a._id);
    const users = await User.find({ _id: { $in: userIds } }).select('name avatar address');
    const userMap = {};
    users.forEach((u) => {
      userMap[u._id.toString()] = u;
    });

    const leaderboard = aggregate.map((item, index) => {
      const u = userMap[item._id.toString()] || {};
      const completed = item.completedCount;
      const points = completed * 50;
      return {
        rank: index + 1,
        volunteerId: item._id,
        name: u.name || 'BhojanSeva Volunteer',
        avatar: u.avatar || '',
        location: u.address || 'Gujarat',
        completedMissions: completed,
        mealsRescued: completed * 15,
        points,
      };
    });

    res.status(200).json({
      success: true,
      count: leaderboard.length,
      leaderboard,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get volunteer stats
// @route   GET /api/volunteer/stats
// @access  Private (Volunteer, Admin)
const getVolunteerStats = async (req, res, next) => {
  try {
    const volunteerId = req.user._id;
    const activeStatuses = [
      'ACCEPTED',
      'EN_ROUTE_TO_DONOR',
      'ARRIVED_AT_DONOR',
      'PICKED_UP',
      'IN_TRANSIT',
      'ARRIVED_AT_NGO',
    ];

    const [completedTasks, pendingTasks, availableCount] = await Promise.all([
      Task.find({ volunteer: volunteerId, status: 'DELIVERED' }).populate('donation', 'peopleServed quantity unit'),
      Task.countDocuments({
        volunteer: volunteerId,
        status: { $in: activeStatuses },
      }),
      Task.countDocuments({
        status: 'ASSIGNED',
        $or: [{ volunteer: null }, { volunteer: { $exists: false } }],
      }),
    ]);

    const totalCompleted = completedTasks.length;
    const peopleHelped = completedTasks.reduce(
      (sum, t) => sum + (t.donation?.peopleServed || 0),
      0
    );
    const totalKg = completedTasks.reduce(
      (sum, t) => sum + (t.donation?.unit === 'kg' ? Number(t.donation?.quantity || 0) : 0),
      0
    );
    const totalKm = completedTasks.reduce((sum, t) => {
      const distStr = t.actualDistance || t.estimatedDistance || '';
      const num = parseFloat(distStr);
      return sum + (Number.isFinite(num) ? num : 0);
    }, 0);

    res.status(200).json({
      success: true,
      stats: {
        totalCompleted,
        pendingTasks,
        availableCount,
        totalDelivered: peopleHelped,
        peopleHelped,
        totalKg: Math.round(totalKg * 10) / 10,
        totalKm: Math.round(totalKm * 10) / 10,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PHASE-3 GRANULAR STATUS TRANSITION ENDPOINTS
// ─────────────────────────────────────────────────────────────────────────────

// Allowed transition map (source → target)
const ALLOWED_TRANSITIONS = {
  ACCEPTED:         ['EN_ROUTE_TO_DONOR'],
  EN_ROUTE_TO_DONOR:['ARRIVED_AT_DONOR'],
  ARRIVED_AT_DONOR: ['PICKED_UP'],      // only via QR, but manual fallback allowed
  PICKED_UP:        ['IN_TRANSIT'],
  IN_TRANSIT:       ['ARRIVED_AT_NGO'],
  ARRIVED_AT_NGO:   ['DELIVERED'],      // only via QR, but manual fallback allowed
};

const TIMESTAMP_FIELDS = {
  EN_ROUTE_TO_DONOR: 'enRouteToDonarAt',
  ARRIVED_AT_DONOR:  'arrivedAtDonorAt',
  IN_TRANSIT:        'inTransitAt',
  ARRIVED_AT_NGO:    'arrivedAtNgoAt',
  DELIVERED:         'deliveredAt',
};

// Generic helper: validate volunteer ownership + transition
const transitionTask = async (req, res, next, toStatus) => {
  try {
    const taskId = req.params.id;
    if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid mission ID format.' });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Mission not found.' });
    }

    if (task.volunteer?.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized. You are not assigned to this mission.' });
    }

    const allowedFrom = ALLOWED_TRANSITIONS[task.status];
    if (!allowedFrom || !allowedFrom.includes(toStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid transition: ${task.status} → ${toStatus}. Allowed next states: ${(allowedFrom || []).join(', ') || 'None'}.`,
      });
    }

    const now = new Date();
    task.status = toStatus;

    // Record transition timestamp
    const tsField = TIMESTAMP_FIELDS[toStatus];
    if (tsField) task[tsField] = now;

    task.verificationAudit.push({
      action: `STATUS_${toStatus}`,
      actorId: req.user._id,
      actorRole: 'volunteer',
      timestamp: now,
      notes: `Status transitioned to ${toStatus} by volunteer ${req.user.name}`,
    });
    await task.save();

    const populated = await Task.findById(task._id)
      .populate({ path: 'donation', populate: { path: 'donor', select: 'name phone organizationName address location' } })
      .populate({ path: 'request', populate: { path: 'recipient', select: 'name phone organizationName address location' } })
      .populate('volunteer', 'name phone email avatar');

    // Milestone notifications (non-blocking)
    const foodTitle = populated?.donation?.title || 'Food Donation';
    const donorId = populated?.donation?.donor?._id || populated?.donation?.donor;
    const recipientId = populated?.request?.recipient?._id || populated?.request?.recipient;

    if (toStatus === 'ARRIVED_AT_DONOR' && donorId) {
      createNotification({
        recipient: donorId,
        sender: req.user._id,
        title: 'Volunteer Arrived at Pickup',
        message: `${req.user.name} has arrived to pick up "${foodTitle}". Please show your Pickup QR.`,
        type: 'ARRIVED_AT_PICKUP',
        relatedDonation: populated?.donation?._id,
        relatedRequest: populated?.request?._id,
        relatedTask: populated._id,
      }).catch(() => {});
    } else if (toStatus === 'IN_TRANSIT' && recipientId) {
      createNotification({
        recipient: recipientId,
        sender: req.user._id,
        title: 'Volunteer Started Delivery',
        message: `${req.user.name} is now on the way to your NGO with "${foodTitle}".`,
        type: 'DELIVERY_STARTED',
        relatedDonation: populated?.donation?._id,
        relatedRequest: populated?.request?._id,
        relatedTask: populated._id,
      }).catch(() => {});
    } else if (toStatus === 'ARRIVED_AT_NGO' && recipientId) {
      createNotification({
        recipient: recipientId,
        sender: req.user._id,
        title: 'Volunteer Arrived at NGO',
        message: `${req.user.name} has arrived with "${foodTitle}". Please scan their Delivery Pass QR.`,
        type: 'ARRIVED_AT_NGO',
        relatedDonation: populated?.donation?._id,
        relatedRequest: populated?.request?._id,
        relatedTask: populated._id,
      }).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: `Status updated to ${toStatus}`,
      task: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Volunteer starts navigation route to donor
// @route   PUT /api/volunteer/tasks/:id/start-pickup-route
// @access  Private (Volunteer, Admin)
const startPickupRoute = (req, res, next) => transitionTask(req, res, next, 'EN_ROUTE_TO_DONOR');

// @desc    Volunteer signals arrival at donor
// @route   PUT /api/volunteer/tasks/:id/arrive-donor
// @access  Private (Volunteer, Admin)
const arriveAtDonor = (req, res, next) => transitionTask(req, res, next, 'ARRIVED_AT_DONOR');

// @desc    Volunteer starts delivery route to NGO (after pickup QR verified)
// @route   PUT /api/volunteer/tasks/:id/start-delivery
// @access  Private (Volunteer, Admin)
const startDelivery = (req, res, next) => transitionTask(req, res, next, 'IN_TRANSIT');

// @desc    Volunteer signals arrival at NGO
// @route   PUT /api/volunteer/tasks/:id/arrive-ngo
// @access  Private (Volunteer, Admin)
const arriveAtNgo = (req, res, next) => transitionTask(req, res, next, 'ARRIVED_AT_NGO');

// @desc    Get donor's pickup QR for their active donation (for display on donor app)
// @route   GET /api/volunteer/tasks/:id/donor-qr
// @access  Private (Donor, Admin)
const getDonorPickupQr = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

    const task = await Task.findById(id)
      .populate({ path: 'donation', populate: { path: 'donor', select: 'name phone organizationName' } })
      .populate({ path: 'request', populate: { path: 'recipient', select: 'name phone organizationName' } })
      .populate('volunteer', 'name phone email avatar');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    // Verify requesting user is the donor of this donation
    const donorId = task.donation?.donor?._id?.toString() || task.donation?.donor?.toString();
    if (donorId !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized. Only the donor of this donation can view this QR.' });
    }

    if (!['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR'].includes(task.status)) {
      return res.status(400).json({
        success: false,
        message: `Pickup QR is not available in current status: ${task.status}.`,
      });
    }

    // Find or generate ACTIVE PICKUP token (reuse existing valid token without rotating)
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
        tokenHash: hashToken(rawToken),
        encryptedToken: encryptToken(rawToken),
        passId,
        purpose: 'PICKUP',
        issuedTo: req.user._id,
        issuedAt: now,
        expiresAt: new Date(now.getTime() + 4 * 3600 * 1000),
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

// @desc    Get volunteer's delivery QR for active mission (shown to NGO to scan)
// @route   GET /api/volunteer/tasks/:id/delivery-qr
// @access  Private (Volunteer, Admin)
const getDeliveryQr = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

    const task = await Task.findById(id)
      .populate({ path: 'donation', populate: { path: 'donor', select: 'name phone organizationName' } })
      .populate({ path: 'request', populate: { path: 'recipient', select: 'name phone organizationName' } })
      .populate('volunteer', 'name phone email avatar');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const volunteerId = task.volunteer?._id?.toString() || task.volunteer?.toString();
    if (volunteerId !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized. You are not assigned to this mission.' });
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

    // Find or generate ACTIVE DELIVERY token (reuse existing valid pass without rotating)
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
        tokenHash: hashToken(rawToken),
        encryptedToken: encryptToken(rawToken),
        passId,
        purpose: 'DELIVERY',
        issuedTo: req.user._id,
        issuedAt: now,
        expiresAt: new Date(now.getTime() + 8 * 3600 * 1000), // 8 hours for delivery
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
      purpose: 'DELIVERY',
      token: rawToken,
      volunteerId: req.user._id.toString(),
      timestamp: qrRecord.issuedAt ? new Date(qrRecord.issuedAt).getTime() : now.getTime(),
    });

    const deliveryPass = {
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

// @desc    Get mission delivery receipt for completed tasks
// @route   GET /api/volunteer/tasks/:id/receipt
// @access  Private
const getMissionReceipt = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

    const task = await Task.findById(id)
      .populate({ path: 'donation', populate: { path: 'donor', select: 'name phone organizationName avatar' } })
      .populate({ path: 'request', populate: { path: 'recipient', select: 'name phone organizationName avatar' } })
      .populate('volunteer', 'name phone email avatar');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    if (task.status !== 'DELIVERED') {
      return res.status(400).json({ success: false, message: 'Receipt is only available for completed missions.' });
    }

    // Authorization: must be donor, volunteer, recipient, or admin
    const donorId = task.donation?.donor?._id?.toString() || task.donation?.donor?.toString();
    const volunteerId = task.volunteer?._id?.toString() || task.volunteer?.toString();
    const recipientId = task.request?.recipient?._id?.toString() || task.request?.recipient?.toString();
    const userId = req.user._id.toString();

    if (![donorId, volunteerId, recipientId].includes(userId) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized to view this receipt.' });
    }

    return res.status(200).json({
      success: true,
      receipt: {
        missionId: task._id,
        status: task.status,
        food: {
          title: task.donation?.title,
          category: task.donation?.category,
          quantity: task.donation?.quantity,
          unit: task.donation?.unit,
          peopleServed: task.donation?.peopleServed,
          images: task.donation?.images || [],
          isVegetarian: task.donation?.isVegetarian,
        },
        donor: {
          name: task.donation?.donor?.name,
          organizationName: task.donation?.donor?.organizationName,
          avatar: task.donation?.donor?.avatar,
          address: task.pickupAddress,
        },
        ngo: {
          name: task.request?.recipient?.name,
          organizationName: task.request?.recipient?.organizationName,
          avatar: task.request?.recipient?.avatar,
          address: task.deliveryAddress,
        },
        volunteer: {
          name: task.volunteer?.name,
          avatar: task.volunteer?.avatar,
          phone: task.volunteer?.phone,
        },
        timeline: {
          acceptedAt: task.acceptedAt,
          pickupVerifiedAt: task.pickupVerifiedAt,
          deliveredAt: task.deliveredAt || task.deliveredTime,
        },
        verification: {
          pickupStatus: task.pickupVerificationStatus,
          deliveryStatus: task.deliveryVerificationStatus,
        },
        distance: task.actualDistance || task.estimatedDistance || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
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
};
