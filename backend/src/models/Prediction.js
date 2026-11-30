const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema({
  proposalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal', required: true },
  modelVersion: { type: String, default: '1.0' },
  approvalProbability: { type: Number, default: 0 },
  priority: { type: String, default: 'medium' },
  predictedCategory: { type: String, default: '' },
  riskScore: { type: Number, default: 0 },
  explanation: { type: mongoose.Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now },
});

predictionSchema.index({ proposalId: 1 });

module.exports = mongoose.model('Prediction', predictionSchema);
