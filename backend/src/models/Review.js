const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  proposalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal', required: true },
  reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  comments: [{
    text: { type: String, required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now },
  }],
  requestedInformation: { type: String, default: null },
  decision: { type: String, enum: ['APPROVED', 'REJECTED', null], default: null },
  rationale: { type: String, default: null },
  decidedAt: { type: Date, default: null },
});

reviewSchema.index({ proposalId: 1 });
reviewSchema.index({ reviewerId: 1 });

module.exports = mongoose.model('Review', reviewSchema);
