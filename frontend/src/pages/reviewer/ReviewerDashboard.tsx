import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../api/client';
import type { Proposal } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';

export const ReviewerDashboard: React.FC = () => {
  const { user } = useAuth();
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [filterTab, setFilterTab] = useState<'pending' | 'needs_info' | 'decided' | 'all'>('pending');
  const [categoryFilter, setCategoryFilter] = useState('');

  const fetchAssigned = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/proposals');
      setProposals(res.data.data.proposals || []);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error?.message || 'Failed to fetch assigned proposals.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssigned();
  }, []);

  const pendingCases = proposals.filter((p) => ['ASSIGNED', 'UNDER_REVIEW'].includes(p.status));
  const waitingInfoCases = proposals.filter((p) => p.status === 'NEEDS_INFORMATION');
  const decidedCases = proposals.filter((p) => ['APPROVED', 'REJECTED'].includes(p.status));

  let displayed = proposals;
  if (filterTab === 'pending') displayed = pendingCases;
  else if (filterTab === 'needs_info') displayed = waitingInfoCases;
  else if (filterTab === 'decided') displayed = decidedCases;

  if (categoryFilter) {
    displayed = displayed.filter((p) => p.category === categoryFilter);
  }

  const categories = Array.from(new Set(proposals.map((p) => p.category).filter(Boolean)));

  return (
    <div style={{ maxWidth: '1240px', margin: '2rem auto', padding: '0 1.5rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Reviewer Header Workbench Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #3730a3 100%)',
          borderRadius: '16px',
          padding: '2rem 2.5rem',
          color: '#ffffff',
          marginBottom: '2rem',
          boxShadow: '0 10px 25px -5px rgba(49, 46, 129, 0.25)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.5rem',
        }}
      >
        <div style={{ maxWidth: '650px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: 'rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(8px)', borderRadius: '9999px', fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: '0.75rem', color: '#c7d2fe' }}>
            <span>🔬</span> Scientific Peer Review Workbench
          </div>
          <h1 style={{ margin: 0, fontSize: '1.85rem', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
            Evaluation Deck: {user?.name || 'Peer Reviewer'}
          </h1>
          <p style={{ margin: '8px 0 0 0', color: '#e0e7ff', fontSize: '0.95rem', lineHeight: 1.5 }}>
            Assess allocated grant candidates, inspect multi-factor AI risk explanations, and issue rigorous, audited funding recommendations.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
          <div style={{ background: 'rgba(255, 255, 255, 0.1)', padding: '10px 16px', borderRadius: '10px', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <div style={{ fontSize: '0.75rem', color: '#c7d2fe', fontWeight: 600, textTransform: 'uppercase' }}>Reviewer Caseload</div>
            <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#ffffff' }}>
              {pendingCases.length} Active / {proposals.length} Total Assigned
            </div>
          </div>
        </div>
      </div>

      {/* Reviewer KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Awaiting Evaluation
            </span>
            <span style={{ fontSize: '1.2rem' }}>📋</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#2563eb', marginTop: '0.4rem' }}>
            {pendingCases.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#2563eb', marginTop: '0.2rem', fontWeight: 600 }}>
            Ready for peer scoring
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Awaiting PI Response
            </span>
            <span style={{ fontSize: '1.2rem' }}>💬</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#d97706', marginTop: '0.4rem' }}>
            {waitingInfoCases.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#d97706', marginTop: '0.2rem' }}>
            Clarification requested
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Decisions Finalized
            </span>
            <span style={{ fontSize: '1.2rem' }}>✅</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#16a34a', marginTop: '0.4rem' }}>
            {decidedCases.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#16a34a', marginTop: '0.2rem', fontWeight: 600 }}>
            Archived in audit ledger
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Evaluation Throughput
            </span>
            <span style={{ fontSize: '1.2rem' }}>⚡</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#475569', marginTop: '0.4rem' }}>
            {proposals.length > 0 ? `${Math.round((decidedCases.length / proposals.length) * 100)}%` : '100%'}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.2rem' }}>
            Cases completed ratio
          </div>
        </div>
      </div>

      {/* Main Reviewer Layout: Queue + Evaluation Rubric */}
      <div className="responsive-dashboard-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: '1.75rem', alignItems: 'start' }}>
        {/* Left Column: Proposals Table */}
        <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
          {/* Filter Bar */}
          <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => setFilterTab('pending')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '20px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: filterTab === 'pending' ? '#3730a3' : '#f1f5f9',
                  color: filterTab === 'pending' ? '#ffffff' : '#475569',
                }}
              >
                🔥 Needs Evaluation ({pendingCases.length})
              </button>
              <button
                onClick={() => setFilterTab('needs_info')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '20px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: filterTab === 'needs_info' ? '#d97706' : '#f1f5f9',
                  color: filterTab === 'needs_info' ? '#ffffff' : '#475569',
                }}
              >
                💬 Awaiting Info ({waitingInfoCases.length})
              </button>
              <button
                onClick={() => setFilterTab('decided')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '20px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: filterTab === 'decided' ? '#16a34a' : '#f1f5f9',
                  color: filterTab === 'decided' ? '#ffffff' : '#475569',
                }}
              >
                ✅ Decided Archive ({decidedCases.length})
              </button>
              <button
                onClick={() => setFilterTab('all')}
                style={{
                  padding: '6px 14px',
                  borderRadius: '20px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  backgroundColor: filterTab === 'all' ? '#0f172a' : '#f1f5f9',
                  color: filterTab === 'all' ? '#ffffff' : '#475569',
                }}
              >
                All Cases ({proposals.length})
              </button>
            </div>

            {categories.length > 0 && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>

          {errorMsg && (
            <div style={{ padding: '1rem', color: '#b91c1c', background: '#fef2f2', fontSize: '0.9rem' }}>
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div style={{ padding: '3.5rem', textAlign: 'center', color: '#64748b' }}>
              Loading reviewer assignment queue…
            </div>
          ) : displayed.length === 0 ? (
            <div style={{ padding: '4rem 1.5rem', textAlign: 'center', color: '#64748b' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>✨</div>
              <p style={{ fontSize: '1.1rem', color: '#334155', fontWeight: 600, margin: '0 0 0.25rem 0' }}>
                Your queue is currently clear
              </p>
              <p style={{ color: '#64748b', fontSize: '0.9rem', margin: 0 }}>
                {filterTab === 'pending'
                  ? 'All assigned proposals have been evaluated.'
                  : 'No proposals match the current filter criteria.'}
              </p>
            </div>
          ) : (
            <div className="custom-scrollbar" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', width: '100%' }}>
              <table style={{ width: '100%', minWidth: '780px', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    <th style={{ padding: '0.85rem 1.25rem', minWidth: '220px' }}>Proposal Title & PI</th>
                    <th style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap', minWidth: '130px' }}>Funding Request</th>
                    <th style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap', minWidth: '140px' }}>AI Pre-Check</th>
                    <th style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap', minWidth: '110px' }}>Status</th>
                    <th style={{ padding: '0.85rem 1.25rem', whiteSpace: 'nowrap', textAlign: 'right', minWidth: '150px' }}>Workbench Action</th>
                  </tr>
                </thead>
                <tbody>
                  {displayed.map((prop) => (
                    <tr key={prop._id} className="table-row-hover" style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <Link
                          to={`/reviewer/proposals/${prop._id}`}
                          style={{ textDecoration: 'none', color: '#0f172a', fontWeight: 600, fontSize: '0.92rem', display: 'block' }}
                        >
                          {prop.title}
                        </Link>
                        <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block', marginTop: '2px' }}>
                          PI: {(prop.applicantId as any)?.name || 'Principal Investigator'} • {prop.category || 'General'}
                        </span>
                      </td>

                      <td style={{ padding: '1rem 1rem', color: '#0f172a', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        ${Number(prop.budget || 0).toLocaleString()}
                        <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748b', fontWeight: 400 }}>
                          {prop.duration || 12} months
                        </span>
                      </td>

                      <td style={{ padding: '1rem 1rem', whiteSpace: 'nowrap' }}>
                        {prop.prediction ? (
                          <div>
                            <span
                              style={{
                                padding: '2px 7px',
                                borderRadius: '4px',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                backgroundColor: prop.prediction.approvalProbability >= 0.7 ? '#ecfdf5' : '#fffbeb',
                                color: prop.prediction.approvalProbability >= 0.7 ? '#047857' : '#b45309',
                              }}
                            >
                              AI: {Math.round(prop.prediction.approvalProbability * 100)}% Likelihood
                            </span>
                            <span style={{ display: 'block', fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                              Risk: {Number(prop.prediction.riskScore).toFixed(2)} • Priority: {prop.prediction.priority}
                            </span>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Awaiting ML run</span>
                        )}
                      </td>

                      <td style={{ padding: '1rem 1rem', whiteSpace: 'nowrap' }}>
                        <StatusBadge status={prop.status} />
                      </td>

                      <td style={{ padding: '1rem 1.25rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <Link
                          to={`/reviewer/proposals/${prop._id}`}
                          style={{
                            padding: '7px 14px',
                            backgroundColor: ['ASSIGNED', 'UNDER_REVIEW'].includes(prop.status) ? '#3730a3' : '#f8fafc',
                            color: ['ASSIGNED', 'UNDER_REVIEW'].includes(prop.status) ? '#ffffff' : '#334155',
                            border: ['ASSIGNED', 'UNDER_REVIEW'].includes(prop.status) ? 'none' : '1px solid #cbd5e1',
                            borderRadius: '6px',
                            textDecoration: 'none',
                            fontWeight: 600,
                            fontSize: '0.82rem',
                            display: 'inline-block',
                            boxShadow: ['ASSIGNED', 'UNDER_REVIEW'].includes(prop.status) ? '0 2px 4px rgba(55, 48, 163, 0.2)' : 'none',
                          }}
                        >
                          {['ASSIGNED', 'UNDER_REVIEW'].includes(prop.status)
                            ? 'Review & Score 🔬'
                            : prop.status === 'NEEDS_INFORMATION'
                            ? 'Inspect Thread 💬'
                            : 'View Record 📑'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Peer Review Rubric & Ethics Standards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '1.5rem', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '0.95rem', color: '#3730a3', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>📐</span> Peer Evaluation Rubric
            </h3>
            <div style={{ fontSize: '0.82rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <strong style={{ color: '#1e293b' }}>1. Technical Merit:</strong> Rigor of proposed methodology, novelty, and feasibility.
              </div>
              <div>
                <strong style={{ color: '#1e293b' }}>2. Resource Allocation:</strong> Proportionality between budget request and deliverables.
              </div>
              <div>
                <strong style={{ color: '#1e293b' }}>3. Team Capability:</strong> Track record, published output, and past project delivery.
              </div>
              <div>
                <strong style={{ color: '#1e293b' }}>4. AI Explainability:</strong> Inspect SHAP / feature attributions before finalizing votes.
              </div>
            </div>
          </div>

          <div style={{ background: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '1.25rem', fontSize: '0.82rem' }}>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              Conflict of Interest Policy
            </div>
            <p style={{ color: '#64748b', margin: 0, lineHeight: 1.4 }}>
              As a certified peer reviewer, you must decline proposals from your own research group, direct co-investigators, or immediate relatives. Contact administration to recuse.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
