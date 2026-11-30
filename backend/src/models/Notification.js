const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  proposalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal', default: null },
  channel: { type: String, default: 'in_app' },
  type: { type: String, required: true },
  message: { type: String, required: true },
  deliveryStatus: { type: String, default: 'delivered' },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

notificationSchema.index({ userId: 1 });
notificationSchema.index({ read: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
