import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../api/client';
import type { Proposal } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../utils/errors';

export const AdminProposalsPage: React.FC = () => {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [reviewers, setReviewers] = useState<Array<{ _id: string; name: string; email: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Assignment modal state
  const [assigningProp, setAssigningProp] = useState<Proposal | null>(null);
  const [selectedReviewerId, setSelectedReviewerId] = useState('');
  const [submittingAssign, setSubmittingAssign] = useState(false);

  // Delete & filter state
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'WAITING' | 'APPROVED' | 'REJECTED'>('ALL');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [propsRes, revsRes] = await Promise.all([
        apiClient.get('/proposals'),
        apiClient.get('/admin/reviewers').catch(() => ({ data: { data: { reviewers: [] } } })),
      ]);

      setProposals(propsRes.data.data.proposals || []);
      setReviewers(revsRes.data.data?.reviewers || []);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error?.message || 'Failed to fetch proposal administration list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAssignReviewer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningProp || !selectedReviewerId) return;

    try {
      setSubmittingAssign(true);
      await apiClient.post(`/proposals/${assigningProp._id}/assign`, {
        reviewerId: selectedReviewerId,
      });

      setActionMsg(`Reviewer assigned to proposal "${assigningProp.title}".`);
      setAssigningProp(null);
      setSelectedReviewerId('');
      fetchData();
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Failed to assign reviewer.'));
    } finally {
      setSubmittingAssign(false);
    }
  };

  const handleDeleteProposal = async (proposal: Proposal) => {
    const confirmed = window.confirm(
      `⚠️ Permanently delete proposal "${proposal.title}"?\n\nThis will remove all associated documents, AI scores, reviews, and audit logs. This action cannot be undone.`
    );
    if (!confirmed) return;
    setDeletingId(proposal._id);
    setErrorMsg('');
    try {
      await apiClient.delete(`/proposals/${proposal._id}`);
      setActionMsg(`Proposal "${proposal.title}" has been permanently deleted.`);
      setProposals(prev => prev.filter(p => p._id !== proposal._id));
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Failed to delete proposal.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '2rem auto', padding: '0 1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <Link to="/admin" style={{ textDecoration: 'none', color: '#64748b', fontSize: '0.85rem' }}>
              ← Admin Dashboard
            </Link>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', color: '#0f172a', fontWeight: 800 }}>Proposal Governance & Reviewer Allocation</h1>
        </div>
      </div>

      {actionMsg && (
        <div style={{ padding: '0.75rem 1rem', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '6px', color: '#065f46', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
          {actionMsg}
        </div>
      )}
      {errorMsg && (
        <div style={{ padding: '0.75rem 1rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#991b1b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
          {errorMsg}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
        {(['ALL', 'WAITING', 'APPROVED', 'REJECTED'] as const).map((tab) => {
          const active = statusFilter === tab;
          const label = tab === 'ALL' ? 'All Proposals' : tab === 'WAITING' ? 'Waiting / In Progress' : tab === 'APPROVED' ? 'Approved' : 'Rejected';
          return (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              style={{
                padding: '6px 14px',
                borderRadius: '9999px',
                border: active ? '1px solid #2563eb' : '1px solid #cbd5e1',
                backgroundColor: active ? '#eff6ff' : '#ffffff',
                color: active ? '#1d4ed8' : '#475569',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div style={{ background: '#ffffff', borderRadius: '10px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>Loading proposals…</div>
        ) : (
          <div className="custom-scrollbar" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', width: '100%' }}>
            <table style={{ width: '100%', minWidth: '780px', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.75rem 1.5rem', minWidth: '220px' }}>Title</th>
                  <th style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap', minWidth: '130px' }}>Applicant</th>
                  <th style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap', minWidth: '110px' }}>Budget</th>
                  <th style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap', minWidth: '110px' }}>Status</th>
                  <th style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap', minWidth: '140px' }}>Assigned Reviewer</th>
                  <th style={{ padding: '0.75rem 1.5rem', whiteSpace: 'nowrap', textAlign: 'right', minWidth: '150px' }}>Actions</th>
                </tr>
              </thead>
            <tbody>
              {proposals
                .filter((p) => {
                  if (statusFilter === 'APPROVED') return p.status === 'APPROVED';
                  if (statusFilter === 'REJECTED') return p.status === 'REJECTED';
                  if (statusFilter === 'WAITING') return !['APPROVED', 'REJECTED'].includes(p.status);
                  return true;
                })
                .map((p) => (
                <tr key={p._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem 1.5rem', fontWeight: 600, color: '#0f172a' }}>{p.title}</td>
                  <td style={{ padding: '1rem 1rem', color: '#475569' }}>
                    {(p.applicantId as any)?.name || 'Applicant'}
                  </td>
                  <td style={{ padding: '1rem 1rem', color: '#0f172a', fontWeight: 500 }}>
                    ${Number(p.budget || 0).toLocaleString()}
                  </td>
                  <td style={{ padding: '1rem 1rem' }}>
                    <StatusBadge status={p.status} />
                  </td>
                  <td style={{ padding: '1rem 1rem', color: '#334155' }}>
                    {(p.assignedReviewerId as any)?.name ? (
                      <span style={{ fontWeight: 600, color: '#0369a1' }}>
                        {(p.assignedReviewerId as any).name}
                      </span>
                    ) : (
                      <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>Unassigned</span>
                    )}
                  </td>
                  <td style={{ padding: '1rem 1.5rem', textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                      {['SUBMITTED', 'AI_ASSESSED', 'ASSIGNED'].includes(p.status) && (
                        <button
                          onClick={() => setAssigningProp(p)}
                          style={{
                            padding: '6px 12px',
                            backgroundColor: '#eff6ff',
                            border: '1px solid #bfdbfe',
                            borderRadius: '6px',
                            color: '#1d4ed8',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {(p.assignedReviewerId as any)?.name ? 'Reassign' : 'Assign'}
                        </button>
                      )}
                      <Link
                        to={`/proposals/${p._id}`}
                        style={{
                          padding: '6px 12px',
                          backgroundColor: '#f1f5f9',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          textDecoration: 'none',
                          color: '#334155',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                        }}
                      >
                        Inspect
                      </Link>
                      <button
                        onClick={() => handleDeleteProposal(p)}
                        disabled={deletingId === p._id}
                        style={{
                          padding: '6px 12px',
                          backgroundColor: '#fef2f2',
                          border: '1px solid #fecaca',
                          borderRadius: '6px',
                          color: '#dc2626',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: deletingId === p._id ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {deletingId === p._id ? 'Deleting…' : 'Delete'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* Assignment Modal */}
      {assigningProp && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <form onSubmit={handleAssignReviewer} style={{ background: '#ffffff', borderRadius: '12px', padding: '2rem', maxWidth: '480px', width: '90%', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', color: '#0f172a' }}>
              Assign Qualified Reviewer
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
              Assigning reviewer for proposal: <strong>{assigningProp.title}</strong>
            </p>

            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Select Reviewer
              </label>
              {reviewers.length > 0 ? (
                <select
                  required
                  value={selectedReviewerId}
                  onChange={(e) => setSelectedReviewerId(e.target.value)}
                  style={{ width: '100%', padding: '0.65rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                >
                  <option value="">-- Choose Reviewer --</option>
                  {reviewers.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.name} ({r.email})
                    </option>
                  ))}
                </select>
              ) : (
                <div>
                  <input
                    type="text"
                    required
                    placeholder="Enter Reviewer User ID..."
                    value={selectedReviewerId}
                    onChange={(e) => setSelectedReviewerId(e.target.value)}
                    style={{ width: '100%', padding: '0.65rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', boxSizing: 'border-box' }}
                  />
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginTop: '4px' }}>
                    Enter the User ObjectId of an active reviewer.
                  </span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setAssigningProp(null)}
                style={{ padding: '8px 16px', background: 'transparent', border: '1px solid #cbd5e1', borderRadius: '6px', color: '#475569', fontWeight: 500, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingAssign || !selectedReviewerId}
                style={{ padding: '8px 18px', backgroundColor: '#2563eb', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: 600, cursor: 'pointer' }}
              >
                {submittingAssign ? 'Assigning…' : 'Confirm Assignment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
