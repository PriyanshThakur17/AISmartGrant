import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';

// Applicant Pages
import { ApplicantDashboard } from './pages/applicant/ApplicantDashboard';
import { NewProposalPage } from './pages/applicant/NewProposalPage';
import { ProposalDetailPage } from './pages/applicant/ProposalDetailPage';

// Reviewer Pages
import { ReviewerDashboard } from './pages/reviewer/ReviewerDashboard';
import { ReviewProposalPage } from './pages/reviewer/ReviewProposalPage';

// Admin Pages
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminProposalsPage } from './pages/admin/AdminProposalsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: Array<'applicant' | 'reviewer' | 'admin'>;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: '#64748b' }}>
        Authenticating session…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Redirect to user's permitted home
    if (user.role === 'admin') return <Navigate to="/admin" replace />;
    if (user.role === 'reviewer') return <Navigate to="/reviewer" replace />;
    return <Navigate to="/applicant" replace />;
  }

  return <>{children}</>;
};

const RootRedirect: React.FC = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (user.role === 'reviewer') return <Navigate to="/reviewer" replace />;
  return <Navigate to="/applicant" replace />;
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#f8fafc', color: '#0f172a' }}>
            <Navbar />
            <main style={{ flex: 1 }}>
              <Routes>
                {/* Home */}
                <Route path="/" element={<RootRedirect />} />

                {/* Auth */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Applicant Flow */}
                <Route
                  path="/applicant"
                  element={
                    <ProtectedRoute allowedRoles={['applicant']}>
                      <ApplicantDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/proposals/new"
                  element={
                    <ProtectedRoute allowedRoles={['applicant', 'admin']}>
                      <NewProposalPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/proposals/:id"
                  element={
                    <ProtectedRoute>
                      <ProposalDetailPage />
                    </ProtectedRoute>
                  }
                />

                {/* Reviewer Flow */}
                <Route
                  path="/reviewer"
                  element={
                    <ProtectedRoute allowedRoles={['reviewer']}>
                      <ReviewerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reviewer/proposals/:id"
                  element={
                    <ProtectedRoute allowedRoles={['reviewer']}>
                      <ReviewProposalPage />
                    </ProtectedRoute>
                  }
                />

                {/* Admin Flow */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/proposals"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminProposalsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Catch-all */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
