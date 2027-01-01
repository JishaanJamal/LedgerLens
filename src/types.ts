import type { Timestamp } from 'firebase/firestore';

export type NavTab =
  | 'home'
  | 'leads'
  | 'opportunities'
  | 'accounts'
  | 'partners'
  | 'cases'
  | 'marketing'
  | 'agents'
  | 'workflows'
  | 'analytics'
  | 'collaboration'
  | 'platform'
  | 'compliance'
  | 'data-exchange'
  | 'hub'
  | 'horizon'
  | 'releases'
  | 'settings';

export type UserRole = 'Admin' | 'Revenue Director' | 'Account Executive' | 'RevOps Lead' | 'Service Lead';
export type AccountTier = 'Enterprise' | 'Mid-Market' | 'Commercial';
export type HealthStatus = 'Healthy' | 'Watch' | 'At Risk';
export type ContactInfluence = 'Economic Buyer' | 'Champion' | 'Technical Evaluator' | 'Stakeholder';
export type LeadSource = 'Inbound Web' | 'Partner Referral' | 'Executive Event' | 'Outbound' | 'Product Trial';
export type LeadStatus = 'New' | 'Working' | 'Qualified' | 'Disqualified';
export type DealStage = 'Qualification' | 'Discovery' | 'Proposal' | 'Negotiation' | 'Closed Won' | 'Closed Lost';
export type RiskLevel = 'Low' | 'Medium' | 'High';
export type CasePriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type CaseStatus = 'New' | 'In Progress' | 'Escalated' | 'Resolved';
export type CaseChannel = 'Email' | 'Portal' | 'Phone' | 'Chat';
export type WorkflowTrigger =
  | 'Lead Created'
  | 'Deal Stage Changed'
  | 'Case Escalated'
  | 'Account Health Drop'
  | 'Renewal Within 60 Days';
export type WorkflowOperator = 'greater_than' | 'less_than' | 'equals' | 'contains';
export type WorkflowAction =
  | 'Create Follow-Up Task'
  | 'Notify Account Owner'
  | 'Escalate to VP'
  | 'Queue AI Brief'
  | 'Update Risk Flag';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP';

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AccountRecord {
  id: string;
  ownerId: string;
  name: string;
  industry: string;
  tier: AccountTier;
  annualRevenue: number;
  healthStatus: HealthStatus;
  churnRisk: number;
  city: string;
  country: string;
  website: string;
  aiSummary: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ContactRecord {
  id: string;
  ownerId: string;
  accountId: string;
  accountName: string;
  firstName: string;
  lastName: string;
  title: string;
  email: string;
  phone: string;
  influence: ContactInfluence;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LeadRecord {
  id: string;
  ownerId: string;
  name: string;
  company: string;
  title: string;
  email: string;
  source: LeadSource;
  status: LeadStatus;
  estimatedValue: number;
  aiScore: number;
  aiRationale: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OpportunityRecord {
  id: string;
  ownerId: string;
  accountId: string;
  accountName: string;
  name: string;
  stage: DealStage;
  amount: number;
  probability: number;
  closeDate: string;
  nextStep: string;
  dealRisk: RiskLevel;
  aiInsight: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ServiceCaseRecord {
  id: string;
  ownerId: string;
  accountId: string;
  accountName: string;
  subject: string;
  description: string;
  priority: CasePriority;
  status: CaseStatus;
  channel: CaseChannel;
  aiResolutionDraft: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkflowRuleRecord {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  trigger: WorkflowTrigger;
  conditionField: string;
  conditionOperator: WorkflowOperator;
  conditionValue: string;
  actionType: WorkflowAction;
  actionTarget: string;
  isActive: boolean;
  executionCount: number;
  lastRunSummary: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkflowLogRecord {
  id: string;
  ownerId: string;
  workflowId: string;
  workflowName: string;
  triggerEvent: string;
  outcome: 'Executed' | 'Skipped' | 'Queued Approval';
  details: string;
  createdAt?: Timestamp;
}

export interface ForecastSnapshotRecord {
  id: string;
  ownerId: string;
  title: string;
  horizon: string;
  expectedTotal: number;
  bestCaseTotal: number;
  conservativeTotal: number;
  summary: string;
  createdAt?: Timestamp;
}

export interface UserSettingsRecord {
  id: string;
  ownerId: string;
  currency: CurrencyCode;
  fiscalQuarter: string;
  autonomousApprovalThreshold: number;
  autoScoreNewLeads: boolean;
  updatedAt?: Timestamp;
}

export interface ExecutiveBriefResult {
  headline: string;
  summary: string;
  priorities: string[];
  outlook: string;
}

export interface ForecastAnalysisResult {
  title: string;
  expectedTotal: number;
  bestCaseTotal: number;
  conservativeTotal: number;
  summary: string;
  winDrivers: string[];
  keyRisks: string[];
  monthlyProjections: Array<{
    month: string;
    conservative: number;
    expected: number;
    bestCase: number;
  }>;
}

export interface TranscriptExtractionResult {
  suggestedStage: DealStage;
  sentiment: 'Positive' | 'Neutral' | 'Cautious';
  probabilityDelta: number;
  summary: string;
  objections: string[];
  nextSteps: string[];
  recommendedFollowUp: string;
}

export type ReleaseStatus = 'Active' | 'Previous' | 'Rolled Back';
export type IncidentSeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type IncidentStatus = 'Open' | 'Mitigated' | 'Rolled Back';

export interface ReleaseSnapshotRecord {
  id: string;
  ownerId: string;
  versionTag: string;
  title: string;
  notes: string;
  status: ReleaseStatus;
  accountsCount: number;
  leadsCount: number;
  opportunitiesCount: number;
  casesCount: number;
  workflowsCount: number;
  pipelineValue: number;
  openCasesCount: number;
  avgChurnRisk: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface IncidentReportRecord {
  id: string;
  ownerId: string;
  releaseVersion: string;
  title: string;
  severity: IncidentSeverity;
  area: string;
  description: string;
  rootCause: string;
  areasOfOpportunity: string;
  focusMetricsSummary: string;
  insights: string;
  customerNotice: string;
  status: IncidentStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface IncidentAnalysisResult {
  rootCause: string;
  rollbackRecommended: boolean;
  areasOfOpportunity: string[];
  focusMetrics: Array<{
    metric: string;
    currentSignal: string;
    targetThreshold: string;
    whyItMatters: string;
  }>;
  insights: string[];
  customerNotice: string;
}

export type CampaignModuleType = 'Campaign' | 'Journey' | 'Order' | 'Loyalty';
export type CampaignStatus = 'Draft' | 'Active' | 'Paused' | 'Completed';

export interface CampaignItemRecord {
  id: string;
  ownerId: string;
  moduleType: CampaignModuleType;
  name: string;
  channel: string;
  status: CampaignStatus;
  budgetOrAmount: number;
  metricValue: number;
  metricLabel: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type FieldOpModuleType = 'Territory' | 'Partner' | 'Article' | 'WorkOrder';
export type FieldOpStatus = 'Active' | 'Scheduled' | 'Draft' | 'Completed';

export interface FieldOpItemRecord {
  id: string;
  ownerId: string;
  moduleType: FieldOpModuleType;
  name: string;
  regionOrCategory: string;
  ownerName: string;
  status: FieldOpStatus;
  targetValue: number;
  details: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type PlatformModuleType = 'Agent' | 'CustomObject' | 'Integration';
export type PlatformStatus = 'Active' | 'Paused' | 'Connected' | 'Pending';

export interface PlatformItemRecord {
  id: string;
  ownerId: string;
  moduleType: PlatformModuleType;
  name: string;
  category: string;
  status: PlatformStatus;
  configSummary: string;
  runsCount: number;
  lastOutput: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ChannelName = 'general' | 'deal-desk' | 'escalations' | 'marketing-ops';

export interface ChannelMessageRecord {
  id: string;
  ownerId: string;
  channel: ChannelName;
  senderName: string;
  recordRef: string;
  body: string;
  createdAt?: Timestamp;
}

export interface AgentRunResult {
  summary: string;
  actionsTaken: string[];
  guardrailCheck: string;
  recommendedFollowUp: string;
}

export type TeamInviteRole =
  | 'Revenue Director'
  | 'Account Executive'
  | 'RevOps Lead'
  | 'Service Lead'
  | 'Read-Only Auditor';

export type TeamAccessScope =
  | 'Full Workspace'
  | 'Sales & Service'
  | 'Analytics Only'
  | 'Compliance Audit';

export type TeamInviteStatus = 'Pending' | 'Active' | 'Revoked';

export interface TeamInviteRecord {
  id: string;
  ownerId: string;
  email: string;
  displayName: string;
  role: TeamInviteRole;
  accessScope: TeamAccessScope;
  status: TeamInviteStatus;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type DataAuditAction = 'Upload' | 'Link Fetch' | 'Bulk Import' | 'Export';

export interface DataAuditLogRecord {
  id: string;
  ownerId: string;
  action: DataAuditAction;
  format: string;
  sourceName: string;
  targetEntity: string;
  rowCount: number;
  duplicatesHandled: number;
  actorEmail: string;
  createdAt?: Timestamp;
}

export const DEAL_STAGES: DealStage[] = [
  'Qualification',
  'Discovery',
  'Proposal',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
];

export const STAGE_PROBABILITY: Record<DealStage, number> = {
  Qualification: 15,
  Discovery: 35,
  Proposal: 55,
  Negotiation: 80,
  'Closed Won': 100,
  'Closed Lost': 0,
};

export function formatCurrency(value: number, currency: CurrencyCode = 'USD', compact = false): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 1 : 0,
  }).format(Number.isFinite(value) ? value : 0);
}
