/**
 * inject_ai.js — Retroactively score unassessed proposals against local AI service
 * Run: node scripts/inject_ai.js
 */
const mongoose = require('mongoose');
const http = require('http');
const https = require('https');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://grantadmin:Priyansh1908@cluster0.vwv3fzc.mongodb.net/smart_grant_platform?retryWrites=true&w=majority';
const AI_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';

const predict = (features) => new Promise((resolve) => {
  const payload = JSON.stringify(features);
  const url = new URL(`${AI_URL}/predict`);
  const client = url.protocol === 'https:' ? https : http;
  const req = client.request({
    hostname: url.hostname,
    port: url.port || (url.protocol === 'https:' ? 443 : 80),
    path: url.pathname,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
    timeout: 65000
  }, (res) => {
    let body = '';
    res.on('data', c => body += c);
    res.on('end', () => {
      try { resolve(JSON.parse(body)); } catch { resolve(null); }
    });
  });
  req.on('error', e => { console.error('AI error:', e.message); resolve(null); });
  req.on('timeout', () => { req.destroy(); resolve(null); });
  req.write(payload);
  req.end();
});

(async () => {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB Atlas');

  const proposals = await mongoose.connection.collection('proposals').find({
    status: { $ne: 'DRAFT' }
  }).toArray();

  const preds = await mongoose.connection.collection('predictions').find({}).toArray();
  const predictedIds = new Set(preds.map(p => p.proposalId.toString()));
  const missing = proposals.filter(p => !predictedIds.has(p._id.toString()));

  console.log(`Found ${missing.length} proposal(s) without AI scores`);

  for (const proposal of missing) {
    console.log(`Scoring: "${proposal.title}"...`);
    const features = {
      title: proposal.title,
      budget: proposal.budget || 50000,
      duration: proposal.duration || 12,
      teamSize: proposal.teamSize || 3,
      teamExperience: proposal.teamExperience || 5.0,
      expectedROI: proposal.expectedROI || 100.0,
      innovationScore: proposal.innovationScore || 5.0,
      previousProjects: proposal.previousProjects || 1,
      category: proposal.category || 'Computer Science & AI',
      grantType: proposal.grantType || 'RESEARCH',
      riskLevel: proposal.riskLevel || 'LOW'
    };

    const result = await predict(features);
    if (result && result.approvalProbability !== undefined) {
      await mongoose.connection.collection('predictions').insertOne({
        proposalId: proposal._id,
        modelVersion: result.modelVersion || 'smart-grant-v1.0-ann',
        approvalProbability: result.approvalProbability,
        priority: result.priority,
        predictedCategory: result.predictedCategory,
        riskScore: result.riskScore,
        explanation: result.explanation || {},
        createdAt: new Date()
      });
      console.log(`  ✅ Scored! Approval: ${Math.round(result.approvalProbability * 100)}% | Risk: ${Math.round(result.riskScore * 100)}% | Priority: ${result.priority}`);
    } else {
      console.log(`  ❌ AI service unreachable for this proposal`);
    }
  }

  if (missing.length === 0) {
    console.log('All proposals already have AI scores!');
  } else {
    console.log('\n✅ AI injection complete!');
  }

  await mongoose.disconnect();
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
