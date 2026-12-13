export type RequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'processing';

export interface RequestItem {
  id: string;
  requesterName: string;
  email: string;
  subject: string;
  category: string;
  priority: 'urgent' | 'high' | 'medium' | 'low';
  receivedDate: string;
  status: RequestStatus;
  message?: string;
  aiSummary?: string;
  classification?: string;
  confidence?: number;
  customer?: any;
  urgency?: string;
  suggestedResponse?: string;
}