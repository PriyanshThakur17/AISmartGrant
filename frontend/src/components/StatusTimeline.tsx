import React from 'react';
import type { ProposalStatus } from '../types';

interface StatusTimelineProps {
  currentStatus: ProposalStatus;
}

const LIFECYCLE_STEPS: { status: ProposalStatus; label: string; desc: string }[] = [
  { status: 'DRAFT', label: 'Draft', desc: 'Authoring proposal details & documents' },
  { status: 'SUBMITTED', label: 'Submitted', desc: 'Sent for intake & validation' },
  { status: 'AI_ASSESSED', label: 'AI Assessed', desc: 'Features evaluated & scored' },
  { status: 'ASSIGNED', label: 'Assigned', desc: 'Allocated to qualified reviewer' },
  { status: 'UNDER_REVIEW', label: 'Under Review', desc: 'Peer review & evaluation in progress' },
  { status: 'APPROVED', label: 'Decision', desc: 'Final review rationale & approval status' },
];

export const StatusTimeline: React.FC<StatusTimelineProps> = ({ currentStatus }) => {
  const getStepIndex = (status: ProposalStatus) => {
    switch (status) {
      case 'DRAFT': return 0;
      case 'SUBMITTED': return 1;
      case 'AI_ASSESSED': return 2;
      case 'ASSIGNED': return 3;
      case 'UNDER_REVIEW':
      case 'NEEDS_INFORMATION': return 4;
      case 'APPROVED':
      case 'REJECTED': return 5;
      default: return 0;
    }
  };

  const currentIndex = getStepIndex(currentStatus);
  const isRejected = currentStatus === 'REJECTED';

  return (
    <div style={{ margin: '1.5rem 0', padding: '1rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative' }}>
        {LIFECYCLE_STEPS.map((step, idx) => {
          const isDone = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          let nodeColor = '#94a3b8';
          let textColor = '#64748b';

          if (isDone) {
            nodeColor = '#10b981';
            textColor = '#0f172a';
          } else if (isCurrent) {
            nodeColor = isRejected ? '#ef4444' : '#3b82f6';
            textColor = isRejected ? '#b91c1c' : '#1d4ed8';
          }

          const label = idx === 5 && isRejected ? 'Rejected' : step.label;

          return (
            <div
              key={step.status}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                flex: 1,
                position: 'relative',
                zIndex: 2,
              }}
            >
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  backgroundColor: isDone ? '#10b981' : isCurrent ? (isRejected ? '#ef4444' : '#3b82f6') : '#e2e8f0',
                  color: isDone || isCurrent ? '#ffffff' : '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  border: `2px solid ${nodeColor}`,
                }}
              >
                {isDone ? '✓' : idx + 1}
              </div>
              <span
                style={{
                  marginTop: '0.5rem',
                  fontSize: '0.8rem',
                  fontWeight: isCurrent ? 700 : 500,
                  color: textColor,
                }}
              >
                {label}
              </span>
              <span style={{ fontSize: '0.7rem', color: '#94a3b8', maxWidth: '120px', marginTop: '2px' }}>
                {step.desc}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
