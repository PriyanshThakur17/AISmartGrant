import React from 'react';
import type { ProposalStatus } from '../types';

interface StatusBadgeProps {
  status: ProposalStatus;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const styles: Record<ProposalStatus, { bg: string; text: string; border: string; label: string }> = {
    DRAFT: { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1', label: 'Draft' },
    SUBMITTED: { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe', label: 'Submitted' },
    AI_ASSESSED: { bg: '#faf5ff', text: '#7e22ce', border: '#e9d5ff', label: 'AI Assessed' },
    ASSIGNED: { bg: '#ecfeff', text: '#0e7490', border: '#a5f3fc', label: 'Reviewer Assigned' },
    UNDER_REVIEW: { bg: '#fffbeb', text: '#b45309', border: '#fde68a', label: 'Under Review' },
    NEEDS_INFORMATION: { bg: '#fff7ed', text: '#c2410c', border: '#fed7aa', label: 'Needs Info' },
    APPROVED: { bg: '#f0fdf4', text: '#15803d', border: '#bbf7d0', label: 'Approved' },
    REJECTED: { bg: '#fef2f2', text: '#b91c1c', border: '#fecaca', label: 'Rejected' },
  };

  const current = styles[status] || { bg: '#f3f4f6', text: '#374151', border: '#e5e7eb', label: status };

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 10px',
        borderRadius: '9999px',
        fontSize: '0.75rem',
        fontWeight: 600,
        backgroundColor: current.bg,
        color: current.text,
        border: `1px solid ${current.border}`,
        textTransform: 'uppercase',
        letterSpacing: '0.025em',
      }}
    >
      <span
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: current.text,
          marginRight: '6px',
        }}
      />
      {current.label}
    </span>
  );
};
