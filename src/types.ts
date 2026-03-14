export type LeadStatus = 'New' | 'Contacted' | 'Qualified' | 'Proposal' | 'Negotiation' | 'Closed Won' | 'Closed Lost';

export interface Activity {
  id: string;
  type: 'status_change' | 'note_added' | 'lead_created' | 'value_updated';
  description: string;
  timestamp: string;
}

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  dueDate: string | null;
}

export interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  value: number;
  status: LeadStatus;
  notes: string;
  tags: string[];
  activities: Activity[];
  tasks: Task[];
  score: number; // 0-100
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  address: string;
  totalSpend: number;
  status: 'active' | 'inactive';
  notes: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SmartView {
  id: string;
  name: string;
  filters: {
    field: keyof Lead;
    operator: 'equals' | 'contains' | 'greaterThan' | 'lessThan';
    value: any;
  }[];
  sortBy: keyof Lead;
  sortOrder: 'asc' | 'desc';
}

export interface CRMState {
  version: number;
  leads: Lead[];
  customers: Customer[];
  smartViews: SmartView[];
}

export const CURRENT_SCHEMA_VERSION = 1;
