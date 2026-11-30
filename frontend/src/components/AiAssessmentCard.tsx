import React from 'react';
import type { Prediction } from '../types';

interface AiAssessmentCardProps {
  prediction?: Prediction | null;
}

export const AiAssessmentCard: React.FC<AiAssessmentCardProps> = ({ prediction }) => {
  if (!prediction) {
    return (
      <div style={{ padding: '1.5rem', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1', textAlign: 'center', color: '#64748b' }}>
        <p style={{ margin: 0, fontWeight: 500 }}>AI Assessment Pending</p>
        <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem' }}>
          This proposal will be analyzed by the ANN scoring service once submitted.
        </p>
      </div>
    );
  }

  const probPercent = Math.round((prediction.approvalProbability || 0) * 100);
  const riskPercent = Math.round((prediction.riskScore || 0) * 100);

  const priorityColors = {
    high: { bg: '#fee2e2', text: '#991b1b' },
    medium: { bg: '#fef3c7', text: '#92400e' },
    low: { bg: '#e0e7ff', text: '#3730a3' },
  };

  const priorityStyle = priorityColors[prediction.priority] || priorityColors.medium;

  return (
    <div style={{ background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a' }}>AI Advisory Assessment</h3>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Model Version: {prediction.modelVersion || 'v1.0-dnn'} • Advisory only
          </span>
        </div>
        <span
          style={{
            padding: '4px 12px',
            borderRadius: '9999px',
            fontSize: '0.75rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            backgroundColor: priorityStyle.bg,
            color: priorityStyle.text,
          }}
        >
          Priority: {prediction.priority}
        </span>
      </div>

      {/* Advisory Banner */}
      <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', padding: '0.75rem', marginBottom: '1.25rem', fontSize: '0.8rem', color: '#166534' }}>
        ℹ️ <strong>Advisory Notice:</strong> AI scores and predictions are strictly advisory tools to assist human reviewers. Decisions are never made automatically by algorithms.
      </div>

      {/* Scores Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        {/* Probability */}
        <div style={{ padding: '1rem', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.25rem' }}>
            AI-Estimated Approval Probability
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: probPercent >= 70 ? '#16a34a' : probPercent >= 40 ? '#d97706' : '#dc2626' }}>
            {probPercent}%
          </div>
          <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '3px', marginTop: '0.5rem', overflow: 'hidden' }}>
            <div
              style={{
                width: `${probPercent}%`,
                height: '100%',
                backgroundColor: probPercent >= 70 ? '#16a34a' : probPercent >= 40 ? '#d97706' : '#dc2626',
              }}
            />
          </div>
        </div>

        {/* Risk Score */}
        <div style={{ padding: '1rem', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.25rem' }}>
            Predicted Risk Level
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: riskPercent <= 30 ? '#16a34a' : riskPercent <= 65 ? '#d97706' : '#dc2626' }}>
            {riskPercent}%
          </div>
          <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '3px', marginTop: '0.5rem', overflow: 'hidden' }}>
            <div
              style={{
                width: `${riskPercent}%`,
                height: '100%',
                backgroundColor: riskPercent <= 30 ? '#16a34a' : riskPercent <= 65 ? '#d97706' : '#dc2626',
              }}
            />
          </div>
        </div>

        {/* Predicted Category */}
        <div style={{ padding: '1rem', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.25rem' }}>
            Predicted Funding Cluster
          </div>
          <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f172a', marginTop: '0.5rem' }}>
            {prediction.predictedCategory || 'General Grant'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
            Automated cluster categorization
          </div>
        </div>
      </div>

      {/* Feature Importance & Explainability */}
      {prediction.explanation && Object.keys(prediction.explanation).length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: '#334155' }}>
            Feature Attribution & Explanation
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {Object.entries(prediction.explanation).map(([feat, weight]) => {
              const numWeight = Number(weight) || 0;
              const isPositive = numWeight >= 0;
              const absVal = Math.min(Math.abs(numWeight) * 100, 100);

              return (
                <div key={feat} style={{ display: 'flex', alignItems: 'center', fontSize: '0.8rem' }}>
                  <span style={{ width: '160px', color: '#475569', textTransform: 'capitalize' }}>
                    {feat.replace(/([A-Z])/g, ' $1')}
                  </span>
                  <div style={{ flex: 1, height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden', margin: '0 10px' }}>
                    <div
                      style={{
                        width: `${absVal}%`,
                        height: '100%',
                        backgroundColor: isPositive ? '#3b82f6' : '#f97316',
                      }}
                    />
                  </div>
                  <span style={{ width: '60px', textAlign: 'right', fontWeight: 600, color: isPositive ? '#2563eb' : '#ea580c' }}>
                    {isPositive ? '+' : ''}{numWeight.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Synthetic Data Caveat */}
      <div style={{ marginTop: '1.25rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9', fontSize: '0.75rem', color: '#94a3b8' }}>
        * <strong>Data Source Caveat:</strong> The predictive model is trained on a synthetic dataset of 10,000 grant application profiles for algorithmic verification. It does not reflect historical government funding decisions.
      </div>
    </div>
  );
};
