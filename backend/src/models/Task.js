const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    donation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      required: true,
    },
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Request',
      required: true,
    },
    volunteer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: [
        'ASSIGNED',         // Task created, waiting for volunteer
        'ACCEPTED',         // Volunteer accepted mission
        'EN_ROUTE_TO_DONOR',// Volunteer started navigation to donor
        'ARRIVED_AT_DONOR', // Volunteer arrived at donor location
        'PICKED_UP',        // Food picked up after QR verification by donor
        'IN_TRANSIT',       // Volunteer en route to NGO
        'ARRIVED_AT_NGO',   // Volunteer arrived at NGO
        'DELIVERED',        // Food delivered after QR verification by NGO
        'CANCELLED',        // Mission cancelled
      ],
      default: 'ASSIGNED',
    },
    pickupAddress: {
      type: String,
      required: true,
    },
    deliveryAddress: {
      type: String,
      required: true,
    },
    pickupCoordinates: {
      type: [Number], // [lng, lat]
      default: null,
    },
    deliveryCoordinates: {
      type: [Number], // [lng, lat]
      default: null,
    },
    // Timestamps for each status transition
    acceptedAt: {
      type: Date,
      default: null,
    },
    enRouteToDonarAt: {
      type: Date,
      default: null,
    },
    arrivedAtDonorAt: {
      type: Date,
      default: null,
    },
    pickupTime: {
      type: Date,
      default: null,
    },
    pickupVerifiedAt: {
      type: Date,
      default: null,
    },
    inTransitAt: {
      type: Date,
      default: null,
    },
    deliveryStartedAt: {
      type: Date,
      default: null,
    },
    arrivedAtNgoAt: {
      type: Date,
      default: null,
    },
    deliveredTime: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    pickupVerificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED'],
      default: 'PENDING',
    },
    pickupVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    deliveryVerificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED'],
      default: 'PENDING',
    },
    deliveryVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    deliveryPassId: {
      type: String,
      default: null,
    },
    trackingActive: {
      type: Boolean,
      default: false,
    },
    impactRecorded: {
      type: Boolean,
      default: false,
    },
    lastKnownVolunteerLocation: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      updatedAt: { type: Date, default: null },
      heading: { type: Number, default: null },
      speed: { type: Number, default: null },
    },
    estimatedDistance: {
      type: String,
      default: '',
    },
    actualDistance: {
      type: String,
      default: '',
    },
    donorContact: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
    },
    recipientContact: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
    },
    verificationAudit: [
      {
        action: { type: String, required: true },
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        actorRole: { type: String },
        timestamp: { type: Date, default: Date.now },
        notes: { type: String, default: '' },
      },
    ],
    notes: {
      type: String,
      default: '',
    },
    cancellationReason: {
      type: String,
      default: '',
    },
    cancellationActorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Idempotency guard: prevent duplicate tasks per request
taskSchema.index({ request: 1 }, { unique: true, sparse: false });
taskSchema.index({ status: 1, volunteer: 1 });
taskSchema.index({ volunteer: 1, status: 1 });

module.exports = mongoose.model('Task', taskSchema);
