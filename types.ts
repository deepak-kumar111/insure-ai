
export enum ClaimStatus {
  DRAFT = 'Draft',
  SUBMITTED = 'Submitted',
  IN_REVIEW = 'In Review',
  ACTION_REQUIRED = 'Action Required',
  APPROVED = 'Approved',
  CLOSED = 'Closed',
  DENIED = 'Denied'
}

export enum ClaimType {
  COLLISION = 'Collision',
  THEFT = 'Theft',
  NATURAL_DISASTER = 'Natural Disaster',
  VANDALISM = 'Vandalism',
  OTHER = 'Other',
  UNKNOWN = 'Unknown'
}

export type CompanyRole = 'Adjuster' | 'Appraiser' | 'Investigator' | 'Manager';

export interface Employee {
  id: string;
  name: string;
  role: CompanyRole;
  avatar: string;
  managerId?: string;
  email: string;
  workloadScore?: number;
}

export interface ClaimAssignment {
  adjusterId?: string;
  appraiserId?: string;
  investigatorId?: string;
  assignmentReason?: string;
}

export interface CostBreakdown {
  parts: number;
  labor: number;
  paint: number;
  tax: number;
  total: number;
  currency: string;
  // Detailed Line Items
  partList?: { name: string; cost: number }[];
  laborHours?: number;
  laborRate?: number;
}

export interface Policy {
  policyNumber: string;
  type: 'Comprehensive' | 'Third Party' | 'Zero Depreciation';
  deductible: number;
  coverageLimit: number;
  inclusions: string[];
  exclusions: string[];
}

export interface RepairQuote {
  id: string;
  shopName: string;
  rating: number;
  estimateAmount: number;
  estimatedCompletion: string;
  status: 'Pending' | 'Received' | 'Accepted';
}

export interface DamageAssessment {
  severity: 'Low' | 'Medium' | 'High' | 'Total Loss';
  affectedParts: string[];
  estimatedCostRange: string;
  summary: string;
  // Detailed Financials
  breakdown?: CostBreakdown;
  coverageAnalysis?: string;
}

export interface DocumentAnalysis {
  type: 'Police Report' | 'Medical Report' | 'Other';
  extractedText: string;
  summary: string;
  isReadable: boolean;
}

export interface BankDetails {
  accountNumber: string;
  ifsc: string;
  bankName: string;
  holderName: string;
}

export interface Claim {
  id: string;
  policyNumber: string;
  vehicleNumber: string;
  incidentDate: string;
  location: string;
  description: string;
  status: ClaimStatus;
  type: ClaimType;
  comments: { author: string; text: string; date: string; role?: CompanyRole }[];
  pendingTasks: string[];
  photos: { url: string; analysis?: DamageAssessment }[];
  documents: { url: string; analysis?: DocumentAnalysis }[];
  createdAt: number;
  
  // Company & Financial Fields
  assignments: ClaimAssignment;
  isFlaggedForFraud: boolean;
  
  estimatedCost?: number;
  costBreakdown?: CostBreakdown;
  isEstimateVerified: boolean;
  
  escalationStatus?: 'None' | 'Requested' | 'Resolved';
  escalationReason?: string;
  
  repairQuotes?: RepairQuote[];
  
  // New Fields
  policeReportFiled?: boolean;
  bankDetails?: BankDetails;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; 
  type: 'Meeting' | 'Review' | 'Deadline' | 'Court';
  claimId?: string;
  assignedTo: string;
  description?: string;
}

export interface User {
  id: string;
  name: string;
  role: 'customer' | 'company';
}
