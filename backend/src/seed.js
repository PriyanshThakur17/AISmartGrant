/**
 * seed.js — Seeds the local MongoDB database with initial demo data,
 * users (Admin, Reviewer, Applicant), departments, proposals, and AI predictions.
 *
 * Run: npm run seed (or node src/seed.js)
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const config = require('./config');

const User = require('./models/User');
const Department = require('./models/Department');
const Proposal = require('./models/Proposal');
const Prediction = require('./models/Prediction');
const Review = require('./models/Review');
const Notification = require('./models/Notification');
const AuditLog = require('./models/AuditLog');

const seedDatabase = async () => {
  try {
    console.log(`🌱 Connecting to MongoDB: ${config.mongoUri}`);
    await mongoose.connect(config.mongoUri);

    console.log('🧹 Clearing existing collections in smart_grant_platform…');
    await Promise.all([
      User.deleteMany({}),
      Department.deleteMany({}),
      Proposal.deleteMany({}),
      Prediction.deleteMany({}),
      Review.deleteMany({}),
      Notification.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);

    console.log('👤 Creating initial users…');
    const adminPass = await bcrypt.hash('Admin1234!', 12);
    const revPass = await bcrypt.hash('Reviewer1234!', 12);
    const appPass = await bcrypt.hash('Applicant1234!', 12);

    const admin = await User.create({
      name: 'System Administrator',
      email: 'admin@grant.edu',
      passwordHash: adminPass,
      role: 'admin',
    });

    const reviewer = await User.create({
      name: 'Prof. Marcus Vance (Peer Reviewer)',
      email: 'reviewer@grant.edu',
      passwordHash: revPass,
      role: 'reviewer',
    });

    const applicant = await User.create({
      name: 'Dr. Sarah Connor (Principal Investigator)',
      email: 'applicant@grant.edu',
      passwordHash: appPass,
      role: 'applicant',
    });

    console.log('🏢 Creating academic departments…');
    const deptCS = await Department.create({
      name: 'Computer Science & AI',
      description: 'Artificial intelligence, quantum compute architectures, cyber-physical systems.',
      reviewerIds: [reviewer._id],
    });

    const deptBio = await Department.create({
      name: 'Biotechnology & Health',
      description: 'Genomic engineering, therapeutic delivery systems, molecular imaging.',
      reviewerIds: [reviewer._id],
    });

    await Department.create({
      name: 'Clean Energy & Climate',
      description: 'Photovoltaic catalysts, solid-state storage, grid resilience.',
      reviewerIds: [reviewer._id],
    });

    // Link department to reviewer
    reviewer.departmentId = deptCS._id;
    await reviewer.save();

    console.log('📄 Creating sample proposals with complete lifecycles…');

    // 1. Approved Proposal
    const propApproved = await Proposal.create({
      applicantId: applicant._id,
      title: 'Ultra-Low Power Neuromorphic Photonic Edge Computing',
      description: 'Developing nanophotonic silicon hardware for ultra-low latency inference on remote sensory drones.',
      category: 'Computer Science & AI',
      grantType: 'RESEARCH',
      budget: 185000,
      duration: 24,
      teamSize: 5,
      teamExperience: 8.5,
      expectedROI: 220,
      innovationScore: 9,
      riskLevel: 'LOW',
      previousProjects: 4,
      status: 'APPROVED',
      assignedReviewerId: reviewer._id,
      submittedAt: new Date(Date.now() - 7 * 24 * 3600 * 1000),
    });

    // Prediction for Approved Proposal
    await Prediction.create({
      proposalId: propApproved._id,
      modelVersion: 'smart-grant-v1.0-ann',
      approvalProbability: 0.92,
      priority: 'high',
      predictedCategory: 'Computer Science & AI',
      riskScore: 0.12,
      explanation: {
        innovationScore: 0.28,
        teamExperience: 0.22,
        expectedROI: 0.18,
        previousProjects: 0.15,
        riskLevel: 0.09,
      },
    });

    // Review for Approved Proposal
    await Review.create({
      proposalId: propApproved._id,
      reviewerId: reviewer._id,
      comments: [
        {
          text: 'The optical interconnect budget is well justified. Please confirm wafer packaging logistics.',
          authorId: reviewer._id,
          createdAt: new Date(Date.now() - 5 * 24 * 3600 * 1000),
        },
        {
          text: 'Logistics confirmed via institutional cleanroom consortium agreement.',
          authorId: applicant._id,
          createdAt: new Date(Date.now() - 4 * 24 * 3600 * 1000),
        },
      ],
      decision: 'APPROVED',
      rationale: 'Outstanding proposal with transformative potential in low-power optical neural acceleration. Technical milestones and risk mitigations are rigorous.',
      decidedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000),
    });

    // 2. Proposal Currently Under Review
    const propReview = await Proposal.create({
      applicantId: applicant._id,
      title: 'CRISPR-Guided Targeted Epigenetic Silencing for Autoimmune Disorders',
      description: 'Investigating high-precision programmable dCas9-effector ribonucleoprotein delivery for targeted suppression of pro-inflammatory cytokines.',
      category: 'Biotechnology & Health',
      grantType: 'APPLIED',
      budget: 240000,
      duration: 36,
      teamSize: 6,
      teamExperience: 7.0,
      expectedROI: 175,
      innovationScore: 8,
      riskLevel: 'MEDIUM',
      previousProjects: 2,
      status: 'UNDER_REVIEW',
      assignedReviewerId: reviewer._id,
      submittedAt: new Date(Date.now() - 3 * 24 * 3600 * 1000),
    });

    await Prediction.create({
      proposalId: propReview._id,
      modelVersion: 'smart-grant-v1.0-ann',
      approvalProbability: 0.78,
      priority: 'medium',
      predictedCategory: 'Biotechnology & Health',
      riskScore: 0.35,
      explanation: {
        innovationScore: 0.24,
        teamExperience: 0.19,
        expectedROI: 0.14,
        riskLevel: -0.08,
      },
    });

    await Review.create({
      proposalId: propReview._id,
      reviewerId: reviewer._id,
      comments: [
        {
          text: 'Please submit in vivo assay pilot data from animal model pre-trials.',
          authorId: reviewer._id,
          createdAt: new Date(Date.now() - 1 * 24 * 3600 * 1000),
        },
      ],
    });

    // 3. Draft Proposal
    await Proposal.create({
      applicantId: applicant._id,
      title: 'Solid-State Sodium-Ion Battery Architecture for Grid Stabilization',
      description: 'Exploration of non-flammable polymer-ceramic composite solid electrolytes for long-duration stationary grid storage.',
      category: 'Clean Energy & Climate',
      grantType: 'COMMERCIALIZATION',
      budget: 95000,
      duration: 18,
      teamSize: 3,
      teamExperience: 4.0,
      expectedROI: 140,
      innovationScore: 7,
      riskLevel: 'LOW',
      previousProjects: 1,
      status: 'DRAFT',
    });

    // Notifications
    await Notification.create({
      userId: applicant._id,
      proposalId: propApproved._id,
      type: 'PROPOSAL_DECIDED',
      message: 'Your grant proposal "Ultra-Low Power Neuromorphic Photonic Edge Computing" has been approved.',
      deliveryStatus: 'mock_delivered',
      read: false,
    });

    await Notification.create({
      userId: reviewer._id,
      proposalId: propReview._id,
      type: 'PROPOSAL_ASSIGNED',
      message: 'You have been allocated a new proposal for review.',
      deliveryStatus: 'mock_delivered',
      read: false,
    });

    // Audit Log
    await AuditLog.create({
      actorId: admin._id,
      action: 'SYSTEM_INITIALIZED',
      entityType: 'System',
      entityId: admin._id,
      safeMetadata: { seedVersion: '1.0', environment: 'local' },
    });

    console.log('✅ Database seeded successfully!');
    console.log('\n======================================================');
    console.log('📌 DEMO LOGIN CREDENTIALS:');
    console.log('------------------------------------------------------');
    console.log('👑 Admin:     admin@grant.edu     / Admin1234!');
    console.log('🔬 Reviewer:  reviewer@grant.edu  / Reviewer1234!');
    console.log('📝 Applicant: applicant@grant.edu / Applicant1234!');
    console.log('======================================================\n');
    console.log('👉 Open MongoDB Compass and press Refresh (or connect to mongodb://127.0.0.1:27017).');
    console.log('   The "smart_grant_platform" database will be immediately visible with all collections!');

    process.exit(0);
  } catch (err) {
    console.error('❌ Seeding error:', err);
    process.exit(1);
  }
};

seedDatabase();
