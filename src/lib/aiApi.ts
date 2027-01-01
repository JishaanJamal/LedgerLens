import type {
  AccountRecord,
  AgentRunResult,
  DealStage,
  ExecutiveBriefResult,
  ForecastAnalysisResult,
  HealthStatus,
  IncidentAnalysisResult,
  IncidentSeverity,
  LeadRecord,
  OpportunityRecord,
  RiskLevel,
  ServiceCaseRecord,
  TranscriptExtractionResult,
  WorkflowAction,
  WorkflowOperator,
  WorkflowTrigger,
} from '../types';

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export function fetchExecutiveBrief(payload: {
  totalPipeline: number;
  weightedPipeline: number;
  winRate: number;
  openCases: number;
  atRiskAccounts: number;
  topOpportunities: Array<{
    name: string;
    accountName: string;
    stage: string;
    amount: number;
    dealRisk: string;
  }>;
}): Promise<ExecutiveBriefResult> {
  return postJson<ExecutiveBriefResult>('/api/ai/executive-brief', payload);
}

export function scoreLeadWithAi(lead: LeadRecord): Promise<{
  aiScore: number;
  aiRationale: string;
  recommendedAction: string;
}> {
  return postJson('/api/ai/score-lead', {
    name: lead.name,
    company: lead.company,
    title: lead.title,
    source: lead.source,
    status: lead.status,
    estimatedValue: lead.estimatedValue,
  });
}

export function predictDealWithAi(
  deal: OpportunityRecord,
  relatedCasesCount: number
): Promise<{
  dealRisk: RiskLevel;
  probability: number;
  aiInsight: string;
  nextBestAction: string;
}> {
  return postJson('/api/ai/predict-deal', {
    name: deal.name,
    accountName: deal.accountName,
    stage: deal.stage,
    amount: deal.amount,
    probability: deal.probability,
    closeDate: deal.closeDate,
    nextStep: deal.nextStep,
    relatedCasesCount,
  });
}

export function draftCaseResolutionWithAi(caseItem: ServiceCaseRecord): Promise<{
  aiResolutionDraft: string;
  rootCause: string;
  escalationRecommended: boolean;
}> {
  return postJson('/api/ai/draft-resolution', {
    subject: caseItem.subject,
    description: caseItem.description,
    accountName: caseItem.accountName,
    priority: caseItem.priority,
    channel: caseItem.channel,
  });
}

export function evaluateAccountHealthWithAi(
  account: AccountRecord,
  openCases: number,
  escalatedCases: number,
  openPipelineValue: number
): Promise<{
  healthStatus: HealthStatus;
  churnRisk: number;
  aiSummary: string;
  expansionPlay: string;
}> {
  return postJson('/api/ai/account-health', {
    name: account.name,
    industry: account.industry,
    tier: account.tier,
    annualRevenue: account.annualRevenue,
    openCases,
    escalatedCases,
    openPipelineValue,
  });
}

export function generateWorkflowWithAi(prompt: string): Promise<{
  name: string;
  description: string;
  trigger: WorkflowTrigger;
  conditionField: string;
  conditionOperator: WorkflowOperator;
  conditionValue: string;
  actionType: WorkflowAction;
  actionTarget: string;
}> {
  return postJson('/api/ai/generate-workflow', { prompt });
}

export function generateForecastWithAi(
  horizon: string,
  opportunities: OpportunityRecord[]
): Promise<ForecastAnalysisResult> {
  return postJson('/api/ai/forecast', {
    horizon,
    opportunities: opportunities.slice(0, 100).map((o) => ({
      name: o.name,
      accountName: o.accountName,
      stage: o.stage,
      amount: o.amount,
      probability: o.probability,
      closeDate: o.closeDate,
      dealRisk: o.dealRisk,
    })),
  });
}

export function askRevenueAnalyst(
  question: string,
  contextSummary: Record<string, unknown>
): Promise<{ answer: string }> {
  return postJson('/api/ai/ask', { question, contextSummary });
}

export function extractTranscriptWithAi(transcript: string): Promise<TranscriptExtractionResult> {
  return postJson<TranscriptExtractionResult>('/api/ai/extract-transcript', { transcript });
}

export function analyzeIncidentWithAi(payload: {
  title: string;
  severity: IncidentSeverity;
  area: string;
  description: string;
  releaseVersion: string;
  metrics: {
    accountsCount: number;
    leadsCount: number;
    opportunitiesCount: number;
    pipelineValue: number;
    openCasesCount: number;
    escalatedCasesCount: number;
    avgChurnRisk: number;
    activeWorkflowsCount: number;
  };
}): Promise<IncidentAnalysisResult> {
  return postJson<IncidentAnalysisResult>('/api/ai/analyze-incident', payload);
}

export function runAgentforceAgent(payload: {
  agentName: string;
  roleCategory: string;
  instructions: string;
  crmSnapshot: Record<string, unknown>;
}): Promise<AgentRunResult> {
  return postJson<AgentRunResult>('/api/ai/agent-run', payload);
}

export async function listProjectDocs(): Promise<string[]> {
  const res = await fetch('/api/docs');
  if (!res.ok) throw new Error('Unable to load documentation list.');
  const data = (await res.json()) as { docs: string[] };
  return data.docs || [];
}

export async function fetchProjectDoc(name: string): Promise<string> {
  const res = await fetch(`/api/docs/${encodeURIComponent(name)}`);
  if (!res.ok) throw new Error(`Unable to load ${name}.`);
  return res.text();
}

export type { DealStage };
