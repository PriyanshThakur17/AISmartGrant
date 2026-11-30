export type Role = 'applicant' | 'reviewer' | 'admin';

export type ProposalStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'AI_ASSESSED'
  | 'ASSIGNED'
  | 'UNDER_REVIEW'
  | 'NEEDS_INFORMATION'
  | 'APPROVED'
  | 'REJECTED';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: Role;
  departmentId?: string;
  isActive: boolean;
  createdAt: string;
}

export interface DocumentItem {
  _id: string;
  proposalId: string;
  storageKey: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedBy: string;
  createdAt: string;
}

export interface Proposal {
  _id: string;
  applicantId: User | string;
  title: string;
  description: string;
  category: string;
  budget: number;
  duration: number;
  teamSize: number;
  teamExperience: number;
  expectedROI: number;
  innovationScore: number;
  riskLevel: string;
  previousProjects: number;
  grantType: string;
  status: ProposalStatus;
  assignedReviewerId?: User | string | null;
  submittedAt?: string | null;
  documentRefs?: DocumentItem[];
  prediction?: Prediction | null;
  createdAt: string;
  updatedAt: string;
}

export interface Prediction {
  _id?: string;
  proposalId: string;
  modelVersion: string;
  approvalProbability: number;
  priority: 'low' | 'medium' | 'high';
  predictedCategory: string;
  riskScore: number;
  explanation: Record<string, number>;
  caveat?: string;
  createdAt?: string;
}

export interface Comment {
  _id?: string;
  text: string;
  authorId: User | string;
  createdAt: string;
}

export interface Review {
  _id?: string;
  proposalId: string;
  reviewerId: User | string;
  comments: Comment[];
  requestedInformation?: string | null;
  decision?: 'APPROVED' | 'REJECTED' | null;
  rationale?: string | null;
  decidedAt?: string | null;
}

export interface NotificationItem {
  _id: string;
  userId: string;
  proposalId?: string;
  channel: string;
  type: string;
  message: string;
  deliveryStatus: string;
  read: boolean;
  createdAt: string;
}

export interface AnalyticsData {
  proposalsByStatus: Record<string, number>;
  usersByRole: Record<string, number>;
  recentProposals: Array<{
    _id: string;
    title: string;
    status: ProposalStatus;
    createdAt: string;
    budget?: number;
    category?: string;
    applicantId: {
      _id: string;
      name: string;
      email: string;
    };
  }>;
  categoryDistribution?: Array<{
    category: string;
    count: number;
    totalBudget: number;
  }>;
  unassignedProposals?: Array<{
    _id: string;
    title: string;
    status: ProposalStatus;
    createdAt: string;
    budget: number;
    category: string;
    applicantId: {
      _id: string;
      name: string;
      email: string;
    };
  }>;
  reviewerWorkloads?: Array<{
    _id: string;
    name: string;
    email: string;
    activeCases: number;
  }>;
  financials?: {
    totalRequested: number;
    totalApproved: number;
  };
}
