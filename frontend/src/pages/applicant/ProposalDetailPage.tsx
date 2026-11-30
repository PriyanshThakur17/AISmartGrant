import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import apiClient from '../../api/client';
import type { Proposal, Prediction, Review } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { StatusTimeline } from '../../components/StatusTimeline';
import { AiAssessmentCard } from '../../components/AiAssessmentCard';
import { getErrorMessage } from '../../utils/errors';
import { useAuth } from '../../context/AuthContext';

export const ProposalDetailPage: React.FC = () => {
  const { user } = useAuth();
  const { id } = useParams<{ id: string }>();
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Comment input
  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // File upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Submit action state
  const [submittingProposal, setSubmittingProposal] = useState(false);

  const fetchProposalData = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get(`/proposals/${id}`);
      const prop = res.data.data.proposal;
      setProposal(prop);

      // Fetch prediction if submitted
      try {
        const predRes = await apiClient.get(`/proposals/${id}/prediction`);
        if (predRes.data.data?.prediction) {
          setPrediction(predRes.data.data.prediction);
        }
      } catch {
        // May not have prediction yet if draft
      }

      // Fetch review record if any
      try {
        const revRes = await apiClient.get(`/proposals/${id}/review`);
        if (revRes.data.data?.review) {
          setReview(revRes.data.data.review);
        }
      } catch {
        // No review yet
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error?.message || 'Failed to load proposal details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchProposalData();
  }, [id]);

  const handleSubmitProposal = async () => {
    if (!window.confirm('Are you sure you want to submit this proposal for peer & AI assessment? You will no longer be able to edit the core fields.')) {
      return;
    }

    try {
      setSubmittingProposal(true);
      const res = await apiClient.post(`/proposals/${id}/submit`);
      setProposal(res.data.data.proposal);
      setActionMsg('Proposal submitted successfully! AI intake evaluation in progress.');
      fetchProposalData();
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Failed to submit proposal.'));
    } finally {
      setSubmittingProposal(false);
    }
  };

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !id) return;

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      setUploading(true);
      await apiClient.post(`/proposals/${id}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSelectedFile(null);
      setActionMsg('Supporting document uploaded successfully.');
      fetchProposalData();
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Upload failed. Allowed: PDF, DOCX, JPG, PNG under 10MB.'));
    } finally {
      setUploading(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !id) return;

    try {
      setSubmittingComment(true);
      await apiClient.post(`/proposals/${id}/comments`, { text: newComment });
      setNewComment('');
      setActionMsg('Comment/response posted.');
      fetchProposalData();
    } catch (err: any) {
      setErrorMsg(getErrorMessage(err, 'Failed to post comment.'));
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDownloadDecisionPdf = async () => {
    if (!id) return;
    try {
      const response = await apiClient.get(`/proposals/${id}/decision-pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Decision_Report_${proposal?.title?.replace(/\s+/g, '_') || 'Proposal'}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err: any) {
      setErrorMsg('Failed to download Decision PDF.');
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
    return <div style={{ maxWidth: '1000px', margin: '4rem auto', textAlign: 'center', color: '#64748b' }}>Loading proposal details…</div>;
  }

  if (!proposal) {
    return (
      <div style={{ maxWidth: '800px', margin: '4rem auto', textAlign: 'center' }}>
        <h2>Proposal Not Found</h2>
        <Link to="/applicant" style={{ color: '#2563eb' }}>Return to dashboard</Link>
      </div>
    );
  }

  const isFinalDecision = proposal.status === 'APPROVED' || proposal.status === 'REJECTED';
  const applicantIdStr =
    typeof proposal?.applicantId === 'object' && proposal?.applicantId !== null
      ? (proposal.applicantId as any)._id?.toString()
      : proposal?.applicantId?.toString();
  const isApplicantOwner = user?.role === 'applicant' && applicantIdStr === user?._id?.toString();

  return (
    <div style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1.5rem' }}>
      {/* Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <Link
              to={user?.role === 'admin' ? '/admin' : '/applicant'}
              style={{ textDecoration: 'none', color: '#64748b', fontSize: '0.85rem' }}
            >
              ← {user?.role === 'admin' ? 'Admin Dashboard' : 'My Proposals'}
            </Link>
            <StatusBadge status={proposal.status} />
          </div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', color: '#0f172a', fontWeight: 800 }}>{proposal.title}</h1>
          <p style={{ margin: '4px 0 0 0', color: '#64748b', fontSize: '0.9rem' }}>
            Category: {proposal.category || 'General'} • Grant Track: {proposal.grantType || 'Research'} • Created: {new Date(proposal.createdAt).toLocaleDateString()}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          {isApplicantOwner && proposal.status === 'DRAFT' && (
            <button
              onClick={handleSubmitProposal}
              disabled={submittingProposal}
              style={{
                padding: '10px 20px',
                backgroundColor: '#16a34a',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.9rem',
                cursor: submittingProposal ? 'not-allowed' : 'pointer',
                boxShadow: '0 2px 4px rgba(22,163,74,0.2)',
              }}
            >
              {submittingProposal ? 'Submitting…' : 'Submit Proposal →'}
            </button>
          )}

          {user?.role === 'admin' && proposal.status === 'DRAFT' && (
            <span style={{ fontSize: '0.82rem', color: '#64748b', background: '#f1f5f9', padding: '6px 12px', borderRadius: '6px', fontWeight: 500 }}>
              Draft in progress by applicant
            </span>
          )}

          {isFinalDecision && (
            <button
              onClick={handleDownloadDecisionPdf}
              style={{
                padding: '10px 18px',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              📄 Download Decision PDF
            </button>
          )}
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

      {/* Lifecycle Status Timeline */}
      <StatusTimeline currentStatus={proposal.status} />

      {/* 2-Column Main Content */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
        {/* Left Column: Details & Communication */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Abstract / Description */}
          <div style={{ background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.1rem', color: '#0f172a' }}>Abstract & Objectives</h3>
            <p style={{ margin: 0, color: '#334155', lineHeight: 1.6, fontSize: '0.95rem' }}>
              {proposal.description || 'No description provided.'}
            </p>
          </div>

          {/* Structured Proposal Metrics */}
          <div style={{ background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#0f172a' }}>Structured Project Features</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', fontSize: '0.9rem' }}>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Requested Budget</span>
                <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '1.1rem' }}>${Number(proposal.budget || 0).toLocaleString()}</span>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Duration</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{proposal.duration || '—'} Months</span>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Team Size & Experience</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{proposal.teamSize} members ({proposal.teamExperience} yrs avg)</span>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Expected ROI / Impact</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{proposal.expectedROI}%</span>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Innovation Score</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{proposal.innovationScore ?? '—'} / 10</span>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.8rem', display: 'block' }}>Risk Classification</span>
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{proposal.riskLevel || '—'}</span>
              </div>
            </div>
          </div>

          {/* AI Assessment Card */}
          <AiAssessmentCard prediction={prediction} />

          {/* Review Decision / Comments Thread */}
          <div style={{ background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#0f172a' }}>
              Peer Review Discussion & Clarifications
            </h3>

            {review?.rationale && (
              <div style={{ padding: '1rem', background: '#f8fafc', borderLeft: '4px solid #2563eb', borderRadius: '4px', marginBottom: '1.5rem' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.25rem' }}>
                  Reviewer Decision Rationale ({review.decision})
                </div>
                <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155' }}>{review.rationale}</p>
                {review.decidedAt && (
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginTop: '0.5rem' }}>
                    Recorded on {new Date(review.decidedAt).toLocaleString()}
                  </span>
                )}
              </div>
            )}

            {/* Existing Comments */}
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
                <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>No comments or requests for information yet.</p>
              )}
            </div>

            {/* Comment Reply Form */}
            <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '0.75rem' }}>
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Type a response or question for the reviewers…"
                style={{ flex: 1, padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
              />
              <button
                type="submit"
                disabled={submittingComment || !newComment.trim()}
                style={{ padding: '0.6rem 1rem', backgroundColor: '#2563eb', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
              >
                Send
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Supporting Documents */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div style={{ background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.05rem', color: '#0f172a' }}>Supporting Documents</h3>

            {/* Document List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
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
                        {(doc.size / 1024).toFixed(1)} KB • {new Date(doc.createdAt).toLocaleDateString()}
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
                      Download
                    </button>
                  </div>
                ))
              ) : (
                <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>No documents attached yet.</p>
              )}
            </div>

            {/* Upload Box (Only available for the authoring applicant while proposal is not decided) */}
            {isApplicantOwner && !isFinalDecision ? (
              <form onSubmit={handleFileUpload} style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.5rem' }}>
                  Attach Document (PDF, DOCX, JPG, PNG)
                </label>
                <input
                  type="file"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  style={{ width: '100%', fontSize: '0.8rem', marginBottom: '0.75rem' }}
                />
                <button
                  type="submit"
                  disabled={uploading || !selectedFile}
                  style={{
                    width: '100%',
                    padding: '8px',
                    backgroundColor: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    color: '#334155',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: uploading || !selectedFile ? 'not-allowed' : 'pointer',
                  }}
                >
                  {uploading ? 'Uploading…' : 'Upload Document'}
                </button>
              </form>
            ) : user?.role === 'admin' ? (
              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem', fontSize: '0.78rem', color: '#64748b', fontStyle: 'italic' }}>
                Institutional Oversight Mode: Only the authoring applicant can upload supporting project documents.
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
