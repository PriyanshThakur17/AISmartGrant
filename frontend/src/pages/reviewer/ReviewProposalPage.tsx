import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import apiClient from '../../api/client';
import type { Proposal, Prediction, Review } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { StatusTimeline } from '../../components/StatusTimeline';
import { AiAssessmentCard } from '../../components/AiAssessmentCard';
import { getErrorMessage } from '../../utils/errors';

export const ReviewProposalPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Comment input
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Decision state
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [rationale, setRationale] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const fetchProposal = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get(`/proposals/${id}`);
      setProposal(res.data.data.proposal);

      try {
        const predRes = await apiClient.get(`/proposals/${id}/prediction`);
        if (predRes.data.data?.prediction) {
          setPrediction(predRes.data.data.prediction);
        }
      } catch {
        // No prediction
      }

      try {
        const revRes = await apiClient.get(`/proposals/${id}/review`);
        if (revRes.data.data?.review) {
          setReview(revRes.data.data.review);
          if (revRes.data.data.review.rationale) {
            setRationale(revRes.data.data.review.rationale);
          }
        }
      } catch {
        // No review
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error?.message || 'Failed to load proposal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchProposal();
  }, [id]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !id) return;

    try {
      setSubmittingComment(true);
      await apiClient.post(`/proposals/${id}/comments`, { text: commentText });
      setCommentText('');
      setActionMsg('Comment/request posted.');
      fetchProposal();
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Failed to post comment.'));
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleRecordDecision = async () => {
    if (!rationale.trim()) {
      setErrorMsg('Mandatory review rationale is required before recording a decision.');
      return;
    }

    try {
      setSubmittingDecision(true);
      await apiClient.post(`/proposals/${id}/decision`, {
        decision,
        rationale,
      });
      setShowConfirmModal(false);
      setActionMsg(`Decision recorded: ${decision}. Notification and decision report issued.`);
      fetchProposal();
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Failed to record decision.'));
    } finally {
      setSubmittingDecision(false);
    }
  };

  const handleDownloadDoc = async (docId: string, originalName: string) => {
    try {
      const response = await apiClient.get(`/documents/${docId}/download`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', originalName);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err: any) {
      setErrorMsg('Failed to download document.');
    }
  };

  if (loading) {
    return <div style={{ maxWidth: '1000px', margin: '4rem auto', textAlign: 'center', color: '#64748b' }}>Loading proposal…</div>;
  }

  if (!proposal) {
    return (
      <div style={{ maxWidth: '800px', margin: '4rem auto', textAlign: 'center' }}>
        <h2>Proposal Not Found</h2>
        <Link to="/reviewer" style={{ color: '#2563eb' }}>Return to Reviewer Queue</Link>
      </div>
    );
  }

  const isDecided = proposal.status === 'APPROVED' || proposal.status === 'REJECTED';

  return (
    <div style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1.5rem' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <Link to="/reviewer" style={{ textDecoration: 'none', color: '#64748b', fontSize: '0.85rem' }}>
              ← Reviewer Queue
            </Link>
            <StatusBadge status={proposal.status} />
          </div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', color: '#0f172a', fontWeight: 800 }}>{proposal.title}</h1>
          <p style={{ margin: '4px 0 0 0', color: '#64748b', fontSize: '0.9rem' }}>
            Applicant: {(proposal.applicantId as any)?.name} ({(proposal.applicantId as any)?.email}) • Category: {proposal.category || 'General'}
          </p>
        </div>

        {isDecided && (
          <span style={{ padding: '8px 16px', background: proposal.status === 'APPROVED' ? '#dcfce7' : '#fee2e2', color: proposal.status === 'APPROVED' ? '#15803d' : '#b91c1c', borderRadius: '6px', fontWeight: 700, fontSize: '0.85rem' }}>
            Final Status: {proposal.status}
          </span>
        )}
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

      <StatusTimeline currentStatus={proposal.status} />

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
        {/* Left Column: Proposal Details & AI Output */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Abstract */}
          <div style={{ background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.1rem', color: '#0f172a' }}>Proposal Abstract</h3>
            <p style={{ margin: 0, color: '#334155', lineHeight: 1.6, fontSize: '0.95rem' }}>
              {proposal.description || 'No description provided.'}
            </p>
          </div>

          {/* Metrics */}
          <div style={{ background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#0f172a' }}>Project Metrics & Feasibility</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', fontSize: '0.9rem' }}>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Requested Budget</span>
                <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '1.1rem' }}>${Number(proposal.budget || 0).toLocaleString()}</span>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Planned Duration</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{proposal.duration} Months</span>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Team Composition</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{proposal.teamSize} personnel ({proposal.teamExperience} yrs avg exp)</span>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Expected ROI</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{proposal.expectedROI}%</span>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Innovation Index</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{proposal.innovationScore ?? '—'} / 10</span>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Applicant Risk Level</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{proposal.riskLevel || '—'}</span>
              </div>
            </div>
          </div>

          {/* AI Assessment with Explainability */}
          <AiAssessmentCard prediction={prediction} />

          {/* Decision Box (If not already decided) */}
          {!isDecided ? (
            <div style={{ background: '#ffffff', borderRadius: '8px', border: '2px solid #2563eb', padding: '1.75rem', boxShadow: '0 4px 6px -1px rgba(37,99,235,0.1)' }}>
              <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.15rem', color: '#0f172a' }}>Record Formal Peer Decision</h3>
              <p style={{ margin: '0 0 1.25rem 0', color: '#64748b', fontSize: '0.85rem' }}>
                Human peer decision is mandatory. A comprehensive rationale must be provided for both approval and rejection.
              </p>

              <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: '#16a34a', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="decisionChoice"
                    value="APPROVED"
                    checked={decision === 'APPROVED'}
                    onChange={() => setDecision('APPROVED')}
                  />
                  Approve Proposal
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: '#dc2626', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="decisionChoice"
                    value="REJECTED"
                    checked={decision === 'REJECTED'}
                    onChange={() => setDecision('REJECTED')}
                  />
                  Reject Proposal
                </label>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Review Rationale & Feedback (Mandatory) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  placeholder="Detail scientific merit, budget appropriateness, feasibility, and reasons for the decision…"
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', boxSizing: 'border-box' }}
                />
              </div>

              <button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                disabled={!rationale.trim()}
                style={{
                  padding: '10px 20px',
                  backgroundColor: decision === 'APPROVED' ? '#16a34a' : '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  cursor: !rationale.trim() ? 'not-allowed' : 'pointer',
                  opacity: !rationale.trim() ? 0.6 : 1,
                }}
              >
                Submit Final Decision ({decision})
              </button>
            </div>
          ) : (
            <div style={{ background: '#f8fafc', borderRadius: '8px', border: '1px solid #cbd5e1', padding: '1.5rem' }}>
              <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', color: '#0f172a' }}>Recorded Decision Rationale</h3>
              <p style={{ margin: '0 0 0.5rem 0', color: '#334155', fontSize: '0.95rem', lineHeight: 1.6 }}>
                {review?.rationale || rationale}
              </p>
              {review?.decidedAt && (
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Decided on {new Date(review.decidedAt).toLocaleString()}
                </span>
              )}
            </div>
          )}

          {/* Clarification & Inquiry Comments */}
          <div style={{ background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#0f172a' }}>Inquiries & Comment Log</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
              {review?.comments && review.comments.length > 0 ? (
                review.comments.map((c, i) => (
                  <div key={i} style={{ padding: '0.75rem 1rem', background: '#f8fafc', borderRadius: '6px', border: '1px solid #f1f5f9' }}>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: '#1e293b' }}>{c.text}</p>
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '4px', display: 'block' }}>
                      {new Date(c.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>No communications recorded.</p>
              )}
            </div>

            <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '0.75rem' }}>
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Ask applicant for clarification or leave internal peer comment…"
                style={{ flex: 1, padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                style={{ padding: '0.6rem 1rem', backgroundColor: '#2563eb', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
              >
                Post
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Documents */}
        <div>
          <div style={{ background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.05rem', color: '#0f172a' }}>Attached Documents</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {proposal.documentRefs && proposal.documentRefs.length > 0 ? (
                proposal.documentRefs.map((doc: any) => (
                  <div
                    key={doc._id}
                    style={{
                      padding: '0.75rem',
                      background: '#f8fafc',
                      borderRadius: '6px',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div style={{ overflow: 'hidden' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#1e293b', display: 'block', textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                        📄 {doc.originalName}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {(doc.size / 1024).toFixed(1)} KB
                      </span>
                    </div>
                    <button
                      onClick={() => handleDownloadDoc(doc._id, doc.originalName)}
                      style={{
                        padding: '4px 8px',
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: '#2563eb',
                        cursor: 'pointer',
                      }}
                    >
                      Inspect
                    </button>
                  </div>
                ))
              ) : (
                <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>No documents provided.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: '#ffffff', borderRadius: '12px', padding: '2rem', maxWidth: '480px', width: '90%', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', color: '#0f172a' }}>
              Confirm {decision} Decision
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.5 }}>
              Are you sure you want to mark proposal <strong>"{proposal.title}"</strong> as <strong>{decision}</strong>?
              This action generates an official decision report and notifies the applicant.
            </p>

            <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0', margin: '1rem 0', fontSize: '0.85rem', color: '#334155' }}>
              <strong>Recorded Rationale:</strong> {rationale}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                style={{ padding: '8px 16px', background: 'transparent', border: '1px solid #cbd5e1', borderRadius: '6px', color: '#475569', fontWeight: 500, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRecordDecision}
                disabled={submittingDecision}
                style={{
                  padding: '8px 18px',
                  backgroundColor: decision === 'APPROVED' ? '#16a34a' : '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 600,
                  cursor: submittingDecision ? 'not-allowed' : 'pointer',
                }}
              >
                {submittingDecision ? 'Recording…' : `Confirm ${decision}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
