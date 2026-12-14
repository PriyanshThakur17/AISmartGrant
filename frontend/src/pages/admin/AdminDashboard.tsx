import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../api/client';
import type { AnalyticsData, User } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [reviewers, setReviewers] = useState<User[]>([]);
  const [allUsers, setAllUsers] = useState<Array<User & { createdAt?: string }>>([]);
  const [selectedReviewers, setSelectedReviewers] = useState<Record<string, string>>({});
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Filters & delete states
  const [proposalFilter, setProposalFilter] = useState<'ALL' | 'WAITING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [deletingProposalId, setDeletingProposalId] = useState<string | null>(null);
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | 'applicant' | 'reviewer'>('ALL');
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);

  // Add Reviewer modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newRevName, setNewRevName] = useState('');
  const [newRevEmail, setNewRevEmail] = useState('');
  const [newRevPassword, setNewRevPassword] = useState('Reviewer1234!');
  const [addingRev, setAddingRev] = useState(false);
  const [revModalError, setRevModalError] = useState('');
  const [deletingRevId, setDeletingRevId] = useState<string | null>(null);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const [resAnalytics, resReviewers, resUsers] = await Promise.all([
        apiClient.get('/admin/analytics'),
        apiClient.get('/admin/reviewers'),
        apiClient.get('/admin/users').catch(() => ({ data: { data: { users: [] } } })),
      ]);
      setData(resAnalytics.data.data);
      setReviewers(resReviewers.data.data.reviewers || []);
      setAllUsers(resUsers.data.data?.users || []);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error?.message || 'Failed to fetch analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handleAssignReviewer = async (proposalId: string) => {
    const reviewerId = selectedReviewers[proposalId];
    if (!reviewerId) {
      alert('Please select a reviewer to assign.');
      return;
    }
    try {
      setAssigningId(proposalId);
      setActionSuccess('');
      await apiClient.post(`/proposals/${proposalId}/assign`, { reviewerId });
      setActionSuccess(`Proposal successfully assigned to reviewer.`);
      await fetchAnalytics();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to assign reviewer.');
    } finally {
      setAssigningId(null);
    }
  };

  const handleAddReviewer = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevModalError('');
    if (!newRevName.trim() || !newRevEmail.trim()) {
      setRevModalError('Reviewer name and email are required.');
      return;
    }
    try {
      setAddingRev(true);
      await apiClient.post('/admin/reviewers', {
        name: newRevName.trim(),
        email: newRevEmail.trim(),
        password: newRevPassword || 'Reviewer1234!',
      });
      setActionSuccess(`Reviewer "${newRevName}" added successfully.`);
      setShowAddModal(false);
      setNewRevName('');
      setNewRevEmail('');
      setNewRevPassword('Reviewer1234!');
      await fetchAnalytics();
    } catch (err: any) {
      setRevModalError(err.response?.data?.error?.message || 'Failed to add reviewer.');
    } finally {
      setAddingRev(false);
    }
  };

  const handleDeleteReviewer = async (revId: string, revName: string) => {
    if (!window.confirm(`Are you sure you want to remove reviewer "${revName}"? Any active assigned proposals will be returned to the triage queue.`)) {
      return;
    }
    try {
      setDeletingRevId(revId);
      await apiClient.delete(`/admin/reviewers/${revId}`);
      setActionSuccess(`Reviewer "${revName}" removed.`);
      await fetchAnalytics();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to delete reviewer.');
    } finally {
      setDeletingRevId(null);
    }
  };

  const handleDeleteProposal = async (proposalId: string, title: string) => {
    if (!window.confirm(`Permanently delete proposal "${title}"?\n\nThis will remove its documents, AI assessment, peer reviews, and audit logs.`)) {
      return;
    }
    try {
      setDeletingProposalId(proposalId);
      setActionSuccess('');
      await apiClient.delete(`/proposals/${proposalId}`);
      setActionSuccess(`Proposal "${title}" deleted successfully.`);
      await fetchAnalytics();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to delete proposal.');
    } finally {
      setDeletingProposalId(null);
    }
  };

  const handleDeleteUser = async (target: User) => {
    const extra = target.role === 'applicant'
      ? 'All proposals and documents submitted by this applicant will also be removed.'
      : target.role === 'reviewer'
      ? 'Any active assigned proposals will be returned to the triage queue.'
      : '';
    if (!window.confirm(`Permanently delete ${target.role} "${target.name}" (${target.email})?\n\n${extra}`)) {
      return;
    }
    try {
      setDeletingUserId(target._id);
      setActionSuccess('');
      await apiClient.delete(`/admin/users/${target._id}`);
      setActionSuccess(`User "${target.name}" (${target.role}) deleted.`);
      await fetchAnalytics();
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Failed to delete user.');
    } finally {
      setDeletingUserId(null);
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: '1240px', margin: '4rem auto', textAlign: 'center', color: '#64748b' }}>
        Loading administrative command deck…
      </div>
    );
  }

  const statusCounts = data?.proposalsByStatus || {};
  const userCounts = data?.usersByRole || {};
  const totalProposals = Object.values(statusCounts).reduce((a, b) => a + b, 0);
  const unassigned = data?.unassignedProposals || [];
  const totalRequested = data?.financials?.totalRequested || 0;
  const totalApproved = data?.financials?.totalApproved || 0;
  const workloads = data?.reviewerWorkloads || [];

  return (
    <div style={{ maxWidth: '1240px', margin: '2rem auto', padding: '0 1.5rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Executive Command Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%)',
          borderRadius: '16px',
          padding: '2rem 2.5rem',
          color: '#ffffff',
          marginBottom: '2rem',
          boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.35)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.5rem',
        }}
      >
        <div style={{ maxWidth: '680px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: 'rgba(255, 255, 255, 0.12)', backdropFilter: 'blur(8px)', borderRadius: '9999px', fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: '0.75rem', color: '#f87171' }}>
            <span>👑</span> Institutional Oversight & Governance
          </div>
          <h1 style={{ margin: 0, fontSize: '1.85rem', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
            Executive Control Deck: {user?.name || 'Administrator'}
          </h1>
          <p style={{ margin: '8px 0 0 0', color: '#cbd5e1', fontSize: '0.95rem', lineHeight: 1.5 }}>
            Institutional resource allocation, reviewer caseload load-balancing, and platform governance across all funding cycles.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link
            to="/admin/proposals"
            style={{
              padding: '12px 20px',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              borderRadius: '10px',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: '0.88rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)',
            }}
          >
            Reviewer Allocation Queue →
          </Link>
          <Link
            to="/proposals/new"
            style={{
              padding: '12px 20px',
              backgroundColor: '#1e293b',
              color: '#ffffff',
              border: '1px solid #475569',
              borderRadius: '10px',
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: '0.88rem',
            }}
          >
            + New Proposal
          </Link>
        </div>
      </div>

      {actionSuccess && (
        <div style={{ padding: '0.85rem 1.25rem', color: '#065f46', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '10px', marginBottom: '1.5rem', fontWeight: 600, fontSize: '0.88rem' }}>
          ✓ {actionSuccess}
        </div>
      )}

      {errorMsg && (
        <div style={{ padding: '1rem', color: '#b91c1c', background: '#fef2f2', borderRadius: '10px', marginBottom: '1.5rem' }}>
          {errorMsg}
        </div>
      )}

      {/* Primary Institutional Financial & Operations KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Total Funding Pipeline
            </span>
            <span style={{ fontSize: '1.2rem' }}>🏛️</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a', marginTop: '0.4rem' }}>
            ${totalRequested.toLocaleString()}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#16a34a', marginTop: '0.2rem', fontWeight: 600 }}>
            ${totalApproved.toLocaleString()} Awarded
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Triage Backlog
            </span>
            <span style={{ fontSize: '1.2rem' }}>⏳</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: unassigned.length > 0 ? '#dc2626' : '#16a34a', marginTop: '0.4rem' }}>
            {unassigned.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.2rem' }}>
            Proposals needing reviewer allocation
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Active Reviewer Pool
            </span>
            <span style={{ fontSize: '1.2rem' }}>👥</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#2563eb', marginTop: '0.4rem' }}>
            {userCounts['reviewer'] || 0}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.2rem' }}>
            {workloads.reduce((acc, w) => acc + w.activeCases, 0)} cases actively under review
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Total Proposals Logged
            </span>
            <span style={{ fontSize: '1.2rem' }}>📊</span>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a', marginTop: '0.4rem' }}>
            {totalProposals}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.2rem' }}>
            From {userCounts['applicant'] || 0} registered PIs
          </div>
        </div>
      </div>

      {/* Section: Direct 1-Click Triage & Reviewer Allocation */}
      {unassigned.length > 0 && (
        <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #fed7aa', marginBottom: '2rem', overflow: 'hidden', boxShadow: '0 4px 12px rgba(249, 115, 22, 0.08)' }}>
          <div style={{ padding: '1.25rem 1.5rem', background: '#fff7ed', borderBottom: '1px solid #fed7aa', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.05rem', color: '#9a3412', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>⚡</span> Triage Queue: Assign Peer Reviewers ({unassigned.length} Pending)
              </h2>
              <p style={{ margin: '3px 0 0 0', color: '#c2410c', fontSize: '0.82rem' }}>
                Allocate incoming applications to subject-matter experts directly from this deck.
              </p>
            </div>
            <Link to="/admin/proposals" style={{ fontSize: '0.82rem', color: '#9a3412', fontWeight: 600, textDecoration: 'none' }}>
              Full Allocation View →
            </Link>
          </div>

          <div className="custom-scrollbar" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', width: '100%' }}>
            <table style={{ width: '100%', minWidth: '760px', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.75rem 1.5rem', minWidth: '220px' }}>Proposal</th>
                  <th style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap', minWidth: '130px' }}>Applicant</th>
                  <th style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap', minWidth: '110px' }}>Budget</th>
                  <th style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap', minWidth: '130px' }}>Category</th>
                  <th style={{ padding: '0.75rem 1.5rem', whiteSpace: 'nowrap', textAlign: 'right', minWidth: '220px' }}>Assign Reviewer</th>
                </tr>
              </thead>
              <tbody>
                {unassigned.map((p) => (
                  <tr key={p._id} className="table-row-hover" style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '0.9rem 1.5rem', fontWeight: 600, color: '#0f172a' }}>
                      <Link to={`/proposals/${p._id}`} style={{ textDecoration: 'none', color: '#0f172a' }}>
                        {p.title}
                      </Link>
                    </td>
                    <td style={{ padding: '0.9rem 1rem', color: '#475569', whiteSpace: 'nowrap' }}>
                      {p.applicantId?.name || 'Applicant'}
                    </td>
                    <td style={{ padding: '0.9rem 1rem', color: '#0f172a', fontWeight: 600, whiteSpace: 'nowrap' }}>
                      ${Number(p.budget || 0).toLocaleString()}
                    </td>
                    <td style={{ padding: '0.9rem 1rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                      {p.category || 'General'}
                    </td>
                    <td style={{ padding: '0.9rem 1.5rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
                        <select
                          value={selectedReviewers[p._id] || ''}
                          onChange={(e) =>
                            setSelectedReviewers({ ...selectedReviewers, [p._id]: e.target.value })
                          }
                          style={{
                            padding: '6px 10px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.82rem',
                            outline: 'none',
                          }}
                        >
                          <option value="">Select Reviewer…</option>
                          {reviewers.map((r) => (
                            <option key={r._id} value={r._id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleAssignReviewer(p._id)}
                          disabled={assigningId === p._id || !selectedReviewers[p._id]}
                          style={{
                            padding: '6px 14px',
                            backgroundColor: '#ea580c',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            opacity: assigningId === p._id || !selectedReviewers[p._id] ? 0.5 : 1,
                          }}
                        >
                          {assigningId === p._id ? 'Assigning…' : 'Assign'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Two Column Grid: Pipeline Lifecycle Funnel + Reviewer Caseloads */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Proposal Lifecycle Funnel */}
        <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '1.5rem', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0f172a', fontWeight: 700 }}>
              Proposal Lifecycle Distribution
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{totalProposals} Active Documents</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
            {[
              { key: 'DRAFT' },
              { key: 'SUBMITTED' },
              { key: 'AI_ASSESSED' },
              { key: 'ASSIGNED' },
              { key: 'UNDER_REVIEW' },
              { key: 'NEEDS_INFORMATION' },
              { key: 'APPROVED' },
              { key: 'REJECTED' },
            ].map(({ key }) => {
              const count = statusCounts[key] || 0;
              const pct = totalProposals > 0 ? Math.round((count / totalProposals) * 100) : 0;
              return (
                <div key={key} style={{ padding: '0.85rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <StatusBadge status={key as any} />
                    <span style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a' }}>{count}</span>
                  </div>
                  <div style={{ height: '4px', background: '#e2e8f0', borderRadius: '2px', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: key === 'APPROVED' ? '#16a34a' : key === 'REJECTED' ? '#ef4444' : '#2563eb' }} />
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px', textAlign: 'right' }}>
                    {pct}% of platform
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Reviewer Workloads & Capacity Deck */}
        <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '1.5rem', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0f172a', fontWeight: 700 }}>
                Reviewer Capacity & Caseloads
              </h3>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{workloads.length} Certified Reviewers</span>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              style={{
                padding: '6px 12px',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              + Add Reviewer
            </button>
          </div>

          {workloads.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
              No active reviewers enrolled.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {workloads.map((rev) => (
                <div
                  key={rev._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.85rem 1rem',
                    background: '#f8fafc',
                    borderRadius: '8px',
                    border: '1px solid #f1f5f9',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.88rem' }}>{rev.name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{rev.email}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        backgroundColor: rev.activeCases === 0 ? '#ecfdf5' : rev.activeCases <= 3 ? '#e0e7ff' : '#fef2f2',
                        color: rev.activeCases === 0 ? '#047857' : rev.activeCases <= 3 ? '#3730a3' : '#b91c1c',
                      }}
                    >
                      {rev.activeCases === 0 ? 'Idle (Available)' : `${rev.activeCases} Active Cases`}
                    </span>
                    <button
                      onClick={() => handleDeleteReviewer(rev._id, rev.name)}
                      disabled={deletingRevId === rev._id}
                      title="Remove Reviewer"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#94a3b8',
                        cursor: 'pointer',
                        padding: '4px 6px',
                        borderRadius: '4px',
                        fontSize: '0.85rem',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = '#dc2626')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Institutional Activity & Recent Submissions */}
      {(() => {
        const recentList = data?.recentProposals || [];
        const filteredRecent = recentList.filter((p) => {
          if (proposalFilter === 'APPROVED') return p.status === 'APPROVED';
          if (proposalFilter === 'REJECTED') return p.status === 'REJECTED';
          if (proposalFilter === 'WAITING') return !['APPROVED', 'REJECTED'].includes(p.status);
          return true;
        });

        const filteredUsers = allUsers.filter((u) => {
          if (userRoleFilter === 'ALL') return true;
          return u.role === userRoleFilter;
        });

        return (
          <>
            <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 2px 6px rgba(0,0,0,0.03)', marginBottom: '2rem' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0f172a', fontWeight: 700 }}>
                    Recent Proposal Submissions
                  </h3>
                  <p style={{ margin: '2px 0 0 0', color: '#64748b', fontSize: '0.82rem' }}>
                    Filter by Waiting, Approved, or Rejected and inspect or delete proposals
                  </p>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
                  {(['ALL', 'WAITING', 'APPROVED', 'REJECTED'] as const).map((tab) => {
                    const active = proposalFilter === tab;
                    const label = tab === 'ALL' ? 'All' : tab === 'WAITING' ? 'Waiting' : tab === 'APPROVED' ? 'Approved' : 'Rejected';
                    return (
                      <button
                        key={tab}
                        onClick={() => setProposalFilter(tab)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '9999px',
                          border: active ? '1px solid #2563eb' : '1px solid #cbd5e1',
                          backgroundColor: active ? '#eff6ff' : '#ffffff',
                          color: active ? '#1d4ed8' : '#475569',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                  <Link to="/admin/proposals" style={{ color: '#2563eb', fontSize: '0.85rem', textDecoration: 'none', fontWeight: 600, marginLeft: '0.5rem' }}>
                    Full Ledger ({totalProposals}) →
                  </Link>
                </div>
              </div>

              {filteredRecent.length > 0 ? (
                <div className="custom-scrollbar" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', width: '100%' }}>
                  <table style={{ width: '100%', minWidth: '820px', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                        <th style={{ padding: '0.75rem 1.5rem' }}>Title</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Applicant</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Budget</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Date</th>
                        <th style={{ padding: '0.75rem 1.5rem', textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRecent.map((p) => (
                        <tr key={p._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '1rem 1.5rem', fontWeight: 600, color: '#0f172a' }}>
                            <Link to={`/proposals/${p._id}`} style={{ textDecoration: 'none', color: '#0f172a' }}>
                              {p.title}
                            </Link>
                          </td>
                          <td style={{ padding: '1rem 1rem', color: '#475569', whiteSpace: 'nowrap' }}>
                            {p.applicantId?.name || 'Applicant'}
                          </td>
                          <td style={{ padding: '1rem 1rem', color: '#0f172a', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            ${Number(p.budget || 0).toLocaleString()}
                          </td>
                          <td style={{ padding: '1rem 1rem', whiteSpace: 'nowrap' }}>
                            <StatusBadge status={p.status} />
                          </td>
                          <td style={{ padding: '1rem 1rem', color: '#64748b', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                            {new Date(p.createdAt).toLocaleDateString()}
                          </td>
                          <td style={{ padding: '1rem 1.5rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}>
                              <Link
                                to={`/proposals/${p._id}`}
                                style={{
                                  padding: '6px 12px',
                                  backgroundColor: '#f1f5f9',
                                  borderRadius: '6px',
                                  textDecoration: 'none',
                                  color: '#334155',
                                  fontWeight: 600,
                                  fontSize: '0.8rem',
                                }}
                              >
                                Inspect →
                              </Link>
                              <button
                                onClick={() => handleDeleteProposal(p._id, p.title)}
                                disabled={deletingProposalId === p._id}
                                style={{
                                  padding: '6px 12px',
                                  backgroundColor: '#fef2f2',
                                  border: '1px solid #fecaca',
                                  borderRadius: '6px',
                                  color: '#dc2626',
                                  fontSize: '0.8rem',
                                  fontWeight: 600,
                                  cursor: deletingProposalId === p._id ? 'not-allowed' : 'pointer',
                                }}
                              >
                                {deletingProposalId === p._id ? 'Deleting…' : 'Delete'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                  No proposals match the selected filter.
                </div>
              )}
            </div>

            {/* Platform Users & Reviewers Management */}
            <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0f172a', fontWeight: 700 }}>
                    Platform Users & Reviewers ({filteredUsers.length})
                  </h3>
                  <p style={{ margin: '2px 0 0 0', color: '#64748b', fontSize: '0.82rem' }}>
                    Manage registered applicants and peer reviewers across the portal
                  </p>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {(['ALL', 'applicant', 'reviewer'] as const).map((roleTab) => {
                    const active = userRoleFilter === roleTab;
                    const label = roleTab === 'ALL' ? 'All Users' : roleTab === 'applicant' ? 'Applicants' : 'Reviewers';
                    return (
                      <button
                        key={roleTab}
                        onClick={() => setUserRoleFilter(roleTab)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '9999px',
                          border: active ? '1px solid #2563eb' : '1px solid #cbd5e1',
                          backgroundColor: active ? '#eff6ff' : '#ffffff',
                          color: active ? '#1d4ed8' : '#475569',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredUsers.length > 0 ? (
                <div className="custom-scrollbar" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', width: '100%' }}>
                  <table style={{ width: '100%', minWidth: '720px', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                        <th style={{ padding: '0.75rem 1.5rem' }}>Name</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Email</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Role</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Joined</th>
                        <th style={{ padding: '0.75rem 1.5rem', textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => {
                        const isSelf = u._id === user?._id;
                        const roleBadgeStyle =
                          u.role === 'admin'
                            ? { bg: '#fef2f2', color: '#991b1b' }
                            : u.role === 'reviewer'
                            ? { bg: '#e0e7ff', color: '#3730a3' }
                            : { bg: '#ecfdf5', color: '#065f46' };
                        return (
                          <tr key={u._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '0.9rem 1.5rem', fontWeight: 600, color: '#0f172a' }}>
                              {u.name} {isSelf && <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500 }}>(You)</span>}
                            </td>
                            <td style={{ padding: '0.9rem 1rem', color: '#475569' }}>{u.email}</td>
                            <td style={{ padding: '0.9rem 1rem' }}>
                              <span
                                style={{
                                  padding: '3px 10px',
                                  borderRadius: '9999px',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  textTransform: 'uppercase',
                                  backgroundColor: roleBadgeStyle.bg,
                                  color: roleBadgeStyle.color,
                                }}
                              >
                                {u.role}
                              </span>
                            </td>
                            <td style={{ padding: '0.9rem 1rem', color: '#64748b', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                              {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                            </td>
                            <td style={{ padding: '0.9rem 1.5rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                              {isSelf ? (
                                <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Protected</span>
                              ) : (
                                <button
                                  onClick={() => handleDeleteUser(u)}
                                  disabled={deletingUserId === u._id}
                                  style={{
                                    padding: '6px 12px',
                                    backgroundColor: '#fef2f2',
                                    border: '1px solid #fecaca',
                                    borderRadius: '6px',
                                    color: '#dc2626',
                                    fontSize: '0.8rem',
                                    fontWeight: 600,
                                    cursor: deletingUserId === u._id ? 'not-allowed' : 'pointer',
                                  }}
                                >
                                  {deletingUserId === u._id ? 'Deleting…' : 'Delete User'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b' }}>
                  No users found in this category.
                </div>
              )}
            </div>
          </>
        );
      })()}

      {/* Add Reviewer Modal */}
      {showAddModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              maxWidth: '440px',
              width: '100%',
              padding: '1.75rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#0f172a', fontWeight: 700 }}>
                Enroll New Peer Reviewer
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            {revModalError && (
              <div style={{ padding: '0.65rem 0.85rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#991b1b', fontSize: '0.82rem', marginBottom: '1rem' }}>
                {revModalError}
              </div>
            )}

            <form onSubmit={handleAddReviewer} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Reviewer Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newRevName}
                  onChange={(e) => setNewRevName(e.target.value)}
                  placeholder="e.g. Dr. Alan Turing"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Institutional Email
                </label>
                <input
                  type="email"
                  required
                  value={newRevEmail}
                  onChange={(e) => setNewRevEmail(e.target.value)}
                  placeholder="e.g. turing@grant.edu"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Temporary Password
                </label>
                <input
                  type="text"
                  required
                  value={newRevPassword}
                  onChange={(e) => setNewRevPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                />
                <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px', display: 'block' }}>
                  Default is <code>Reviewer1234!</code>
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#475569',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingRev}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '6px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: addingRev ? 'not-allowed' : 'pointer',
                    opacity: addingRev ? 0.7 : 1,
                  }}
                >
                  {addingRev ? 'Enrolling…' : 'Enroll Reviewer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
