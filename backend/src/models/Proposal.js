const mongoose = require('mongoose');

const STATUSES = [
  'DRAFT', 'SUBMITTED', 'AI_ASSESSED', 'ASSIGNED',
  'UNDER_REVIEW', 'NEEDS_INFORMATION', 'APPROVED', 'REJECTED',
];

const proposalSchema = new mongoose.Schema(
  {
    applicantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    category: { type: String, default: '' },
    budget: { type: Number, default: 0 },
    duration: { type: Number, default: 0 },
    teamSize: { type: Number, default: 1 },
    teamExperience: { type: Number, default: 0 },
    expectedROI: { type: Number, default: 0 },
    innovationScore: { type: Number, min: 1, max: 10, default: null },
    riskLevel: { type: String, default: '' },
    previousProjects: { type: Number, default: 0 },
    grantType: { type: String, default: '' },
    status: { type: String, enum: STATUSES, default: 'DRAFT' },
    assignedReviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    submittedAt: { type: Date, default: null },
    documentRefs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
  },
  { timestamps: true },
);

proposalSchema.index({ applicantId: 1 });
proposalSchema.index({ status: 1 });
proposalSchema.index({ assignedReviewerId: 1 });
proposalSchema.index({ submittedAt: -1 });

proposalSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Proposal', proposalSchema);
