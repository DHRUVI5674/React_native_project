const mongoose = require('mongoose');

const qrTokenSchema = new mongoose.Schema(
  {
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: function () {
        return this.purpose === 'PICKUP' || this.purpose === 'DELIVERY';
      },
      index: true,
      default: null,
    },
    donation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      default: null,
    },
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Request',
      default: null,
    },
    tokenHash: {
      type: String,
      required: true,
      index: true,
    },
    encryptedToken: {
      type: String,
      default: null,
    },
    passId: {
      type: String,
      default: null,
    },
    purpose: {
      type: String,
      enum: ['PICKUP', 'DELIVERY', 'VOLUNTEER_ID'],
      required: true,
    },
    issuedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    usedAt: {
      type: Date,
      default: null,
    },
    usedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'USED', 'EXPIRED', 'REVOKED'],
      default: 'ACTIVE',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

qrTokenSchema.index({ task: 1, purpose: 1, status: 1 });
qrTokenSchema.index({ issuedTo: 1, purpose: 1, status: 1 });

module.exports = mongoose.model('QrToken', qrTokenSchema);
