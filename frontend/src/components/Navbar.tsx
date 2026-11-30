import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleStyles: Record<string, { bg: string; text: string; border: string; label: string }> = {
    admin: { bg: '#fee2e2', text: '#991b1b', border: '#fca5a5', label: 'Admin' },
    reviewer: { bg: '#e0e7ff', text: '#3730a3', border: '#c7d2fe', label: 'Reviewer' },
    applicant: { bg: '#ecfdf5', text: '#065f46', border: '#a7f3d0', label: 'Applicant' },
  };

  const currentStyle = user ? roleStyles[user.role] || roleStyles.applicant : null;

  return (
    <header style={{ background: '#ffffff', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, zIndex: 100 }}>
      <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '0.85rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
          <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.025em' }}>
              Smart<span style={{ color: '#2563eb' }}>Grant</span>
            </span>
            <span style={{ fontSize: '0.7rem', padding: '2px 6px', background: '#f1f5f9', color: '#475569', borderRadius: '4px', fontWeight: 600 }}>
              AI Smart Grants
            </span>
          </Link>

          {user && (
            <nav style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
              {user.role === 'applicant' && (
                <>
                  <Link to="/applicant" style={{ textDecoration: 'none', color: '#065f46', fontSize: '0.9rem', fontWeight: 600 }}>
                    Applicant Dashboard
                  </Link>
                  <Link to="/proposals/new" style={{ textDecoration: 'none', color: '#2563eb', fontSize: '0.9rem', fontWeight: 600 }}>
                    + New Proposal
                  </Link>
                </>
              )}

              {user.role === 'reviewer' && (
                <>
                  <Link to="/reviewer" style={{ textDecoration: 'none', color: '#3730a3', fontSize: '0.9rem', fontWeight: 600 }}>
                    Reviewer Assessment Queue
                  </Link>
                </>
              )}

              {user.role === 'admin' && (
                <>
                  <Link to="/admin" style={{ textDecoration: 'none', color: '#991b1b', fontSize: '0.9rem', fontWeight: 600 }}>
                    Admin Oversight
                  </Link>
                  <Link to="/admin/proposals" style={{ textDecoration: 'none', color: '#334155', fontSize: '0.9rem', fontWeight: 500 }}>
                    Reviewer Allocation
                  </Link>
                  <Link to="/proposals/new" style={{ textDecoration: 'none', color: '#2563eb', fontSize: '0.9rem', fontWeight: 500 }}>
                    + Create Proposal
                  </Link>
                </>
              )}
            </nav>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {user ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 600 }}>
                  {user.name}
                </span>
                {currentStyle && (
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: '9999px',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      backgroundColor: currentStyle.bg,
                      color: currentStyle.text,
                      border: `1px solid ${currentStyle.border}`,
                    }}
                  >
                    {currentStyle.label}
                  </span>
                )}
              </div>
              <button
                onClick={handleLogout}
                style={{
                  padding: '6px 12px',
                  background: 'transparent',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  color: '#475569',
                  fontSize: '0.8rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <Link
                to="/login"
                style={{
                  padding: '6px 14px',
                  textDecoration: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  color: '#334155',
                }}
              >
                Sign in
              </Link>
              <Link
                to="/register"
                style={{
                  padding: '6px 14px',
                  textDecoration: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  borderRadius: '6px',
                }}
              >
                Create Account
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
