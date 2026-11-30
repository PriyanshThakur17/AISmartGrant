import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../api/client';
import type { Proposal } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';

export const ApplicantDashboard: React.FC = () => {
  const { user } = useAuth();
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTab, setActiveTab] = useState<'ALL' | 'DRAFT' | 'IN_REVIEW' | 'NEEDS_INFO' | 'DECIDED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchProposals = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/proposals');
      setProposals(res.data.data.proposals || []);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error?.message || 'Failed to load proposals.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProposals();
  }, []);

  // Filter logic
  const inReviewStatuses = ['SUBMITTED', 'AI_ASSESSED', 'ASSIGNED', 'UNDER_REVIEW'];
  const decidedStatuses = ['APPROVED', 'REJECTED'];

  const filteredProposals = proposals.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (activeTab === 'DRAFT') return p.status === 'DRAFT';
    if (activeTab === 'IN_REVIEW') return inReviewStatuses.includes(p.status);
    if (activeTab === 'NEEDS_INFO') return p.status === 'NEEDS_INFORMATION';
    if (activeTab === 'DECIDED') return decidedStatuses.includes(p.status);
    return true;
  });

  const needsInfoProposals = proposals.filter((p) => p.status === 'NEEDS_INFORMATION');
  const totalFundingSought = proposals.reduce((acc, p) => acc + (p.budget || 0), 0);
  const totalApprovedFunding = proposals
    .filter((p) => p.status === 'APPROVED')
    .reduce((acc, p) => acc + (p.budget || 0), 0);

  const stats = {
    total: proposals.length,
    drafts: proposals.filter((p) => p.status === 'DRAFT').length,
    inReview: proposals.filter((p) => inReviewStatuses.includes(p.status)).length,
    needsInfo: needsInfoProposals.length,
    approved: proposals.filter((p) => p.status === 'APPROVED').length,
  };

  return (
    <div style={{ maxWidth: '1240px', margin: '2rem auto', padding: '0 1.5rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Principal Investigator Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #064e3b 0%, #047857 50%, #0f766e 100%)',
          borderRadius: '16px',
          padding: '2rem 2.5rem',
          color: '#ffffff',
          marginBottom: '2rem',
          boxShadow: '0 10px 25px -5px rgba(6, 78, 59, 0.25)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.5rem',
        }}
      >
        <div style={{ maxWidth: '650px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: 'rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(8px)', borderRadius: '9999px', fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: '0.75rem', color: '#a7f3d0' }}>
            <span>🎓</span> Principal Investigator Portal
          </div>
          <h1 style={{ margin: 0, fontSize: '1.85rem', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
            Welcome back, {user?.name || 'Applicant'}
          </h1>
          <p style={{ margin: '8px 0 0 0', color: '#d1fae5', fontSize: '0.95rem', lineHeight: 1.5 }}>
            Prepare high-impact grant proposals, review real-time AI viability pre-checks, and track your applications through institutional peer review.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link
            to="/proposals/new"
            style={{
              padding: '12px 24px',
              backgroundColor: '#ffffff',
              color: '#065f46',
              borderRadius: '10px',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: '0.92rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              transition: 'transform 0.1s ease',
            }}
          >
            <span>+</span> Start New Proposal
          </Link>
        </div>
      </div>

      {/* Urgent Clarification Alert if Reviewer requested information */}
      {needsInfoProposals.length > 0 && (
        <div
          style={{
            background: '#fffbeb',
            border: '1px solid #fcd34d',
            borderRadius: '12px',
            padding: '1.25rem 1.5rem',
            marginBottom: '2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            boxShadow: '0 2px 4px rgba(245, 158, 11, 0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span style={{ fontSize: '1.8rem' }}>⚠️</span>
            <div>
              <div style={{ fontWeight: 700, color: '#92400e', fontSize: '0.95rem' }}>
                Action Required: {needsInfoProposals.length} proposal{needsInfoProposals.length > 1 ? 's need' : ' needs'} additional information
              </div>
              <div style={{ color: '#b45309', fontSize: '0.85rem', marginTop: '2px' }}>
                The evaluation panel has requested clarifications. Reply promptly to resume the review process.
              </div>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('NEEDS_INFO')}
            style={{
              padding: '8px 16px',
              background: '#d97706',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            View Clarification Requests →
          </button>
        </div>
      )}

      {/* Applicant KPI Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Total Funding Sought
            </span>
            <span style={{ fontSize: '1.2rem' }}>💰</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a', marginTop: '0.4rem' }}>
            ${totalFundingSought.toLocaleString()}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#16a34a', marginTop: '0.2rem', fontWeight: 600 }}>
            ${totalApprovedFunding.toLocaleString()} Awarded to Date
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Drafts in Progress
            </span>
            <span style={{ fontSize: '1.2rem' }}>📝</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#475569', marginTop: '0.4rem' }}>
            {stats.drafts}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.2rem' }}>
            Unsubmitted applications
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              In Peer Review
            </span>
            <span style={{ fontSize: '1.2rem' }}>⏳</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#d97706', marginTop: '0.4rem' }}>
            {stats.inReview}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#d97706', marginTop: '0.2rem' }}>
            Awaiting committee decision
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Approved Grants
            </span>
            <span style={{ fontSize: '1.2rem' }}>🎉</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#16a34a', marginTop: '0.4rem' }}>
            {stats.approved}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#16a34a', marginTop: '0.2rem', fontWeight: 600 }}>
            Decision letters ready
          </div>
        </div>
      </div>

      {/* Main Content Area: Proposals + Applicant Guidance */}
      <div className="responsive-dashboard-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: '1.75rem', alignItems: 'start' }}>
        {/* Left Column: Proposals Table & Filter Bar */}
        <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
          {/* Controls Bar */}
          <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => setActiveTab('ALL')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '20px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: activeTab === 'ALL' ? '#065f46' : '#f1f5f9',
                  color: activeTab === 'ALL' ? '#ffffff' : '#475569',
                }}
              >
                All ({proposals.length})
              </button>
              <button
                onClick={() => setActiveTab('DRAFT')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '20px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: activeTab === 'DRAFT' ? '#475569' : '#f1f5f9',
                  color: activeTab === 'DRAFT' ? '#ffffff' : '#475569',
                }}
              >
                Drafts ({stats.drafts})
              </button>
              <button
                onClick={() => setActiveTab('IN_REVIEW')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '20px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: activeTab === 'IN_REVIEW' ? '#d97706' : '#f1f5f9',
                  color: activeTab === 'IN_REVIEW' ? '#ffffff' : '#475569',
                }}
              >
                In Review ({stats.inReview})
              </button>
              {stats.needsInfo > 0 && (
                <button
                  onClick={() => setActiveTab('NEEDS_INFO')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '20px',
                    border: 'none',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    backgroundColor: activeTab === 'NEEDS_INFO' ? '#dc2626' : '#fee2e2',
                    color: activeTab === 'NEEDS_INFO' ? '#ffffff' : '#991b1b',
                  }}
                >
                  ⚠️ Needs Info ({stats.needsInfo})
                </button>
              )}
              <button
                onClick={() => setActiveTab('DECIDED')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '20px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: activeTab === 'DECIDED' ? '#16a34a' : '#f1f5f9',
                  color: activeTab === 'DECIDED' ? '#ffffff' : '#475569',
                }}
              >
                Decided ({stats.approved})
              </button>
            </div>

            {/* Search Input */}
            <input
              type="text"
              placeholder="Search by title or category…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                padding: '7px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                width: '210px',
                outline: 'none',
              }}
            />
          </div>

          {errorMsg && (
            <div style={{ padding: '1rem', color: '#b91c1c', background: '#fef2f2', fontSize: '0.9rem' }}>
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div style={{ padding: '3.5rem', textAlign: 'center', color: '#64748b' }}>
              Loading your grant proposals…
            </div>
          ) : filteredProposals.length === 0 ? (
            <div style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📄</div>
              <p style={{ fontSize: '1.1rem', color: '#334155', fontWeight: 600, margin: '0 0 0.5rem 0' }}>
                No proposals found
              </p>
              <p style={{ color: '#64748b', fontSize: '0.9rem', margin: '0 0 1.5rem 0' }}>
                {searchQuery ? 'Try adjusting your search criteria.' : 'Draft your next research proposal to begin.'}
              </p>
              <Link
                to="/proposals/new"
                style={{
                  padding: '9px 18px',
                  backgroundColor: '#065f46',
                  color: '#ffffff',
                  borderRadius: '8px',
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                }}
              >
                + Draft New Proposal
              </Link>
            </div>
          ) : (
            <div className="custom-scrollbar" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', width: '100%' }}>
              <table style={{ width: '100%', minWidth: '820px', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    <th style={{ padding: '0.9rem 1.25rem', width: '30%', minWidth: '220px' }}>Proposal Details</th>
                    <th style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap', minWidth: '140px' }}>Category</th>
                    <th style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap', minWidth: '120px' }}>Requested Budget</th>
                    <th style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap', minWidth: '120px' }}>AI Viability</th>
                    <th style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap', minWidth: '110px' }}>Status</th>
                    <th style={{ padding: '0.9rem 1.5rem', whiteSpace: 'nowrap', textAlign: 'right', minWidth: '150px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProposals.map((prop) => (
                    <tr key={prop._id} className="table-row-hover" style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <Link
                          to={`/proposals/${prop._id}`}
                          style={{ textDecoration: 'none', color: '#0f172a', fontWeight: 600, fontSize: '0.92rem', display: 'block' }}
                        >
                          {prop.title}
                        </Link>
                        <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', marginTop: '3px' }}>
                          Type: {prop.grantType || 'Standard'} • Duration: {prop.duration || 12} mo.
                        </span>
                      </td>

                      <td style={{ padding: '1rem 1rem', whiteSpace: 'nowrap' }}>
                        <span style={{ padding: '4px 8px', background: '#f1f5f9', color: '#334155', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 500 }}>
                          {prop.category || 'General'}
                        </span>
                      </td>

                      <td style={{ padding: '1rem 1rem', color: '#0f172a', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        ${Number(prop.budget || 0).toLocaleString()}
                      </td>

                      <td style={{ padding: '1rem 1rem', whiteSpace: 'nowrap' }}>
                        {prop.prediction ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <span
                              style={{
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                backgroundColor: prop.prediction.approvalProbability >= 0.7 ? '#ecfdf5' : prop.prediction.approvalProbability >= 0.4 ? '#fffbeb' : '#fef2f2',
                                color: prop.prediction.approvalProbability >= 0.7 ? '#047857' : prop.prediction.approvalProbability >= 0.4 ? '#b45309' : '#b91c1c',
                              }}
                            >
                              {Math.round(prop.prediction.approvalProbability * 100)}% Match
                            </span>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Pending Submit</span>
                        )}
                      </td>

                      <td style={{ padding: '1rem 1rem', whiteSpace: 'nowrap' }}>
                        <StatusBadge status={prop.status} />
                      </td>

                      <td style={{ padding: '1rem 1.5rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <Link
                          to={`/proposals/${prop._id}`}
                          style={{
                            padding: '6px 14px',
                            backgroundColor: prop.status === 'NEEDS_INFORMATION' ? '#dc2626' : '#ffffff',
                            color: prop.status === 'NEEDS_INFORMATION' ? '#ffffff' : '#1e293b',
                            border: prop.status === 'NEEDS_INFORMATION' ? 'none' : '1px solid #cbd5e1',
                            borderRadius: '6px',
                            textDecoration: 'none',
                            fontWeight: 600,
                            fontSize: '0.8rem',
                            display: 'inline-block',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                          }}
                        >
                          {prop.status === 'DRAFT'
                            ? 'Edit Draft ✏️'
                            : prop.status === 'NEEDS_INFORMATION'
                            ? 'Respond 💬'
                            : prop.status === 'APPROVED'
                            ? 'Award Details 📜'
                            : 'View Status →'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Applicant Resources & Submission Tips */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '1.5rem', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '0.95rem', color: '#065f46', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>💡</span> Grant Writing Guidelines
            </h3>
            <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.82rem', color: '#475569', lineHeight: 1.6 }}>
              <li style={{ marginBottom: '6px' }}>
                <strong>Clear ROI & Impact:</strong> Detail measurable milestones and community or scientific benefit.
              </li>
              <li style={{ marginBottom: '6px' }}>
                <strong>Budget Breakdown:</strong> Itemize personnel, compute resources, and lab equipment.
              </li>
              <li style={{ marginBottom: '6px' }}>
                <strong>AI Pre-Check:</strong> Once submitted, the multi-output ML model provides advisory feature attribution.
              </li>
              <li>
                <strong>Supporting Attachments:</strong> Upload PDF project specs and investigator bios for review.
              </li>
            </ul>
          </div>

          <div style={{ background: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '1.25rem', fontSize: '0.82rem' }}>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              Institutional Review Cycle
            </div>
            <p style={{ color: '#64748b', margin: '0 0 8px 0', lineHeight: 1.4 }}>
              Current academic term: Fall Cycle 2026. Peer evaluations conclude within 14 business days of submission.
            </p>
            <div style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 600 }}>
              ✓ All systems operating normally
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
