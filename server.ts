import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dns from 'node:dns/promises';
import net from 'node:net';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL = 'gemini-helium';

function handleAiError(res: Response, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error('Gemini API error:', message);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || !process.env.GEMINI_API_KEY) {
    res.status(401).json({
      error: 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.',
    });
    return;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error: 'AI quota limit reached. Please retry shortly or check Settings > Secrets.',
    });
    return;
  }
  res.status(502).json({ error: `AI request failed: ${message}` });
}

async function createJsonInteraction<T>(
  input: string,
  systemInstruction: string,
  schema: Record<string, unknown>
): Promise<T> {
  const interaction = await ai.interactions.create({
    model: MODEL,
    input,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Model returned an empty structured response.');
  }
  return JSON.parse(text) as T;
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// 1. Executive Brief
const executiveBriefSchema = z.object({
  totalPipeline: z.number(),
  weightedPipeline: z.number(),
  winRate: z.number(),
  openCases: z.number(),
  atRiskAccounts: z.number(),
  topOpportunities: z.array(z.object({
    name: z.string(),
    accountName: z.string(),
    stage: z.string(),
    amount: z.number(),
    dealRisk: z.string(),
  })).max(12),
});

app.post('/api/ai/executive-brief', async (req: Request, res: Response) => {
  const parsed = executiveBriefSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid executive brief payload.' });
    return;
  }
  try {
    const result = await createJsonInteraction<{
      headline: string;
      summary: string;
      priorities: string[];
      outlook: string;
    }>(
      `Analyze this live CRM snapshot and produce a crisp executive revenue brief:\n${JSON.stringify(parsed.data, null, 2)}`,
      'You are an executive Chief Revenue Officer analyst. Provide direct, concrete, quantitative advice with zero fluff or buzzwords.',
      {
        type: 'object',
        properties: {
          headline: { type: 'string', description: 'One concise takeaway headline under 14 words.' },
          summary: { type: 'string', description: '2-3 sentences summarizing pipeline health and risk.' },
          priorities: { type: 'array', items: { type: 'string' }, description: '3 specific next actions to execute this week.' },
          outlook: { type: 'string', description: 'Short quarterly attainment outlook sentence.' },
        },
        required: ['headline', 'summary', 'priorities', 'outlook'],
      }
    );
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

// 2. Lead Conversion Scoring
const scoreLeadSchema = z.object({
  name: z.string().min(1).max(120),
  company: z.string().min(1).max(140),
  title: z.string().max(100),
  source: z.string().max(60),
  status: z.string().max(40),
  estimatedValue: z.number().min(0),
});

app.post('/api/ai/score-lead', async (req: Request, res: Response) => {
  const parsed = scoreLeadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid lead payload.' });
    return;
  }
  try {
    const result = await createJsonInteraction<{
      aiScore: number;
      aiRationale: string;
      recommendedAction: string;
    }>(
      `Score the conversion likelihood of this B2B sales lead:\n${JSON.stringify(parsed.data, null, 2)}`,
      'You are a predictive revenue scoring engine. Assign an integer conversion score from 0 to 100 based on buyer seniority, channel intent, deal size, and stage. Explain concretely.',
      {
        type: 'object',
        properties: {
          aiScore: { type: 'integer', description: 'Conversion probability score 0-100.' },
          aiRationale: { type: 'string', description: 'Concise 2-sentence explanation of key scoring factors.' },
          recommendedAction: { type: 'string', description: 'Single best outreach or qualification step.' },
        },
        required: ['aiScore', 'aiRationale', 'recommendedAction'],
      }
    );
    const clampedScore = Math.max(0, Math.min(100, Math.round(result.aiScore)));
    res.json({ ...result, aiScore: clampedScore });
  } catch (error) {
    handleAiError(res, error);
  }
});

// 3. Deal Risk & Next-Best-Action Prediction
const predictDealSchema = z.object({
  name: z.string().min(1).max(160),
  accountName: z.string().max(140),
  stage: z.string().max(40),
  amount: z.number().min(0),
  probability: z.number().min(0).max(100),
  closeDate: z.string().max(20),
  nextStep: z.string().max(240),
  relatedCasesCount: z.number().int().min(0).optional(),
});

app.post('/api/ai/predict-deal', async (req: Request, res: Response) => {
  const parsed = predictDealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid opportunity payload.' });
    return;
  }
  try {
    const result = await createJsonInteraction<{
      dealRisk: 'Low' | 'Medium' | 'High';
      probability: number;
      aiInsight: string;
      nextBestAction: string;
    }>(
      `Evaluate this enterprise deal for close probability, risk tier, and next best action:\n${JSON.stringify(parsed.data, null, 2)}`,
      'You are an enterprise deal desk analyst. Assess stage discipline, missing next steps, close-date urgency, and open support cases.',
      {
        type: 'object',
        properties: {
          dealRisk: { type: 'string', enum: ['Low', 'Medium', 'High'] },
          probability: { type: 'integer', description: 'Calibrated win probability 0-100.' },
          aiInsight: { type: 'string', description: '2-3 crisp sentences describing risk factors and momentum.' },
          nextBestAction: { type: 'string', description: 'Concrete next step with clear owner intent.' },
        },
        required: ['dealRisk', 'probability', 'aiInsight', 'nextBestAction'],
      }
    );
    res.json({
      ...result,
      probability: Math.max(0, Math.min(100, Math.round(result.probability))),
    });
  } catch (error) {
    handleAiError(res, error);
  }
});

// 4. Service Case AI Resolution Draft
const draftResolutionSchema = z.object({
  subject: z.string().min(1).max(160),
  description: z.string().max(2000),
  accountName: z.string().max(140),
  priority: z.string().max(20),
  channel: z.string().max(20),
});

app.post('/api/ai/draft-resolution', async (req: Request, res: Response) => {
  const parsed = draftResolutionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid service case payload.' });
    return;
  }
  try {
    const result = await createJsonInteraction<{
      aiResolutionDraft: string;
      rootCause: string;
      escalationRecommended: boolean;
    }>(
      `Draft a customer-ready resolution response and root-cause hypothesis for this support ticket:\n${JSON.stringify(parsed.data, null, 2)}`,
      'You are a senior enterprise support engineer. Be empathetic, concise, actionable, and professional.',
      {
        type: 'object',
        properties: {
          aiResolutionDraft: { type: 'string', description: 'Polished customer reply ready to send.' },
          rootCause: { type: 'string', description: 'Likely technical or operational root cause.' },
          escalationRecommended: { type: 'boolean', description: 'Whether engineering/VP escalation is advised.' },
        },
        required: ['aiResolutionDraft', 'rootCause', 'escalationRecommended'],
      }
    );
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

// 5. Account Health & Churn Risk Forecast
const accountHealthSchema = z.object({
  name: z.string().min(1).max(140),
  industry: z.string().max(80),
  tier: z.string().max(40),
  annualRevenue: z.number().min(0),
  openCases: z.number().int().min(0),
  escalatedCases: z.number().int().min(0),
  openPipelineValue: z.number().min(0),
});

app.post('/api/ai/account-health', async (req: Request, res: Response) => {
  const parsed = accountHealthSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid account health payload.' });
    return;
  }
  try {
    const result = await createJsonInteraction<{
      healthStatus: 'Healthy' | 'Watch' | 'At Risk';
      churnRisk: number;
      aiSummary: string;
      expansionPlay: string;
    }>(
      `Evaluate this customer account's retention risk and expansion readiness:\n${JSON.stringify(parsed.data, null, 2)}`,
      'You are a Customer Success analytics engine. Return realistic health classification and actionable retention guidance.',
      {
        type: 'object',
        properties: {
          healthStatus: { type: 'string', enum: ['Healthy', 'Watch', 'At Risk'] },
          churnRisk: { type: 'integer', description: 'Predicted 90-day churn probability percentage 0-100.' },
          aiSummary: { type: 'string', description: 'Concise 2-sentence account health assessment.' },
          expansionPlay: { type: 'string', description: 'Concrete upsell, cross-sell, or stabilization recommendation.' },
        },
        required: ['healthStatus', 'churnRisk', 'aiSummary', 'expansionPlay'],
      }
    );
    res.json({
      ...result,
      churnRisk: Math.max(0, Math.min(100, Math.round(result.churnRisk))),
    });
  } catch (error) {
    handleAiError(res, error);
  }
});

// 6. Natural Language Workflow Builder
const generateWorkflowSchema = z.object({
  prompt: z.string().min(5).max(800),
});

app.post('/api/ai/generate-workflow', async (req: Request, res: Response) => {
  const parsed = generateWorkflowSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please describe the automation rule (5-800 characters).' });
    return;
  }
  try {
    const result = await createJsonInteraction<{
      name: string;
      description: string;
      trigger: 'Lead Created' | 'Deal Stage Changed' | 'Case Escalated' | 'Account Health Drop' | 'Renewal Within 60 Days';
      conditionField: string;
      conditionOperator: 'greater_than' | 'less_than' | 'equals' | 'contains';
      conditionValue: string;
      actionType: 'Create Follow-Up Task' | 'Notify Account Owner' | 'Escalate to VP' | 'Queue AI Brief' | 'Update Risk Flag';
      actionTarget: string;
    }>(
      `Convert this automation goal into a structured CRM workflow rule:\n"${parsed.data.prompt}"`,
      'You are an enterprise CRM workflow architect. Choose the closest valid trigger, operator, and action enum values strictly matching the schema.',
      {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Concise workflow title.' },
          description: { type: 'string', description: '1-2 sentence explanation of when and why it fires.' },
          trigger: {
            type: 'string',
            enum: ['Lead Created', 'Deal Stage Changed', 'Case Escalated', 'Account Health Drop', 'Renewal Within 60 Days'],
          },
          conditionField: { type: 'string', description: 'Field name such as amount, aiScore, priority, churnRisk, stage.' },
          conditionOperator: { type: 'string', enum: ['greater_than', 'less_than', 'equals', 'contains'] },
          conditionValue: { type: 'string', description: 'Threshold or matching string.' },
          actionType: {
            type: 'string',
            enum: ['Create Follow-Up Task', 'Notify Account Owner', 'Escalate to VP', 'Queue AI Brief', 'Update Risk Flag'],
          },
          actionTarget: { type: 'string', description: 'Recipient role, queue, or target record note.' },
        },
        required: ['name', 'description', 'trigger', 'conditionField', 'conditionOperator', 'conditionValue', 'actionType', 'actionTarget'],
      }
    );
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

// 7. Quarterly Predictive Revenue Forecast
const forecastSchema = z.object({
  horizon: z.string().min(2).max(60),
  opportunities: z.array(z.object({
    name: z.string(),
    accountName: z.string(),
    stage: z.string(),
    amount: z.number(),
    probability: z.number(),
    closeDate: z.string(),
    dealRisk: z.string(),
  })).max(100),
});

app.post('/api/ai/forecast', async (req: Request, res: Response) => {
  const parsed = forecastSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid forecast payload.' });
    return;
  }
  try {
    const result = await createJsonInteraction<{
      title: string;
      expectedTotal: number;
      bestCaseTotal: number;
      conservativeTotal: number;
      summary: string;
      winDrivers: string[];
      keyRisks: string[];
      monthlyProjections: Array<{ month: string; conservative: number; expected: number; bestCase: number }>;
    }>(
      `Generate a quantitative revenue forecast for horizon "${parsed.data.horizon}" from these opportunities:\n${JSON.stringify(parsed.data.opportunities, null, 2)}`,
      'You are an FP&A and RevOps forecasting model. Ensure conservativeTotal <= expectedTotal <= bestCaseTotal, grounded directly in the deal amounts, stages, probabilities, and risks provided. Produce 4 sequential month projections.',
      {
        type: 'object',
        properties: {
          title: { type: 'string' },
          expectedTotal: { type: 'number' },
          bestCaseTotal: { type: 'number' },
          conservativeTotal: { type: 'number' },
          summary: { type: 'string', description: 'Concise executive forecast narrative.' },
          winDrivers: { type: 'array', items: { type: 'string' } },
          keyRisks: { type: 'array', items: { type: 'string' } },
          monthlyProjections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                month: { type: 'string' },
                conservative: { type: 'number' },
                expected: { type: 'number' },
                bestCase: { type: 'number' },
              },
              required: ['month', 'conservative', 'expected', 'bestCase'],
            },
          },
        },
        required: ['title', 'expectedTotal', 'bestCaseTotal', 'conservativeTotal', 'summary', 'winDrivers', 'keyRisks', 'monthlyProjections'],
      }
    );
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

// 8. Interactive Revenue Analyst Q&A
const askSchema = z.object({
  question: z.string().min(3).max(800),
  contextSummary: z.record(z.string(), z.unknown()),
});

app.post('/api/ai/ask', async (req: Request, res: Response) => {
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid question.' });
    return;
  }
  try {
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `Live CRM context:\n${JSON.stringify(parsed.data.contextSummary, null, 2)}\n\nQuestion: ${parsed.data.question}`,
      system_instruction: 'You are a concise enterprise Revenue Operations analyst. Answer strictly from the CRM context provided using clear bullet points or short paragraphs. Include concrete numbers whenever available.',
      generation_config: { thinking_level: 'low' },
      store: false,
    });
    res.json({ answer: interaction.output_text?.trim() || 'No analysis was returned.' });
  } catch (error) {
    handleAiError(res, error);
  }
});

// 9. Autonomous Meeting Transcript Ingestion (Near-Future Capability)
const transcriptSchema = z.object({
  transcript: z.string().min(20).max(8000),
});

app.post('/api/ai/extract-transcript', async (req: Request, res: Response) => {
  const parsed = transcriptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please paste a call transcript or meeting notes (20-8000 characters).' });
    return;
  }
  try {
    const result = await createJsonInteraction<{
      suggestedStage: string;
      sentiment: 'Positive' | 'Neutral' | 'Cautious';
      probabilityDelta: number;
      summary: string;
      objections: string[];
      nextSteps: string[];
      recommendedFollowUp: string;
    }>(
      `Extract structured CRM deal updates from this sales call transcript:\n\n${parsed.data.transcript}`,
      'You are an autonomous conversation intelligence engine for an enterprise CRM. Extract actionable deal progression, objections, sentiment, and concrete follow-up actions.',
      {
        type: 'object',
        properties: {
          suggestedStage: { type: 'string', enum: ['Qualification', 'Discovery', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost'] },
          sentiment: { type: 'string', enum: ['Positive', 'Neutral', 'Cautious'] },
          probabilityDelta: { type: 'integer', description: 'Suggested probability change between -25 and +25.' },
          summary: { type: 'string' },
          objections: { type: 'array', items: { type: 'string' } },
          nextSteps: { type: 'array', items: { type: 'string' } },
          recommendedFollowUp: { type: 'string' },
        },
        required: ['suggestedStage', 'sentiment', 'probabilityDelta', 'summary', 'objections', 'nextSteps', 'recommendedFollowUp'],
      }
    );
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

// 10. Incident Diagnostics, Areas of Opportunity & Focus Metrics
const incidentAnalysisSchema = z.object({
  title: z.string().min(3).max(160),
  severity: z.enum(['Low', 'Medium', 'High', 'Critical']),
  area: z.string().max(80),
  description: z.string().min(5).max(2000),
  releaseVersion: z.string().max(40),
  metrics: z.object({
    accountsCount: z.number(),
    leadsCount: z.number(),
    opportunitiesCount: z.number(),
    pipelineValue: z.number(),
    openCasesCount: z.number(),
    escalatedCasesCount: z.number(),
    avgChurnRisk: z.number(),
    activeWorkflowsCount: z.number(),
  }),
});

app.post('/api/ai/analyze-incident', async (req: Request, res: Response) => {
  const parsed = incidentAnalysisSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please describe the issue (5-2000 characters).' });
    return;
  }
  try {
    const result = await createJsonInteraction<{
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
    }>(
      `Analyze this CRM release/operational incident and recommend rollback guidance, areas of opportunity, focus metrics, and insights:\n${JSON.stringify(parsed.data, null, 2)}`,
      'You are a Site Reliability & Revenue Operations incident commander. Provide practical, plain-language diagnosis with specific metrics tied directly to the provided numbers.',
      {
        type: 'object',
        properties: {
          rootCause: { type: 'string', description: 'Concise likely root cause summary.' },
          rollbackRecommended: { type: 'boolean', description: 'Whether rolling back to the prior stable release is advised.' },
          areasOfOpportunity: {
            type: 'array',
            items: { type: 'string' },
            description: '3-4 concrete areas of opportunity to prevent recurrence and improve performance.',
          },
          focusMetrics: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                metric: { type: 'string' },
                currentSignal: { type: 'string' },
                targetThreshold: { type: 'string' },
                whyItMatters: { type: 'string' },
              },
              required: ['metric', 'currentSignal', 'targetThreshold', 'whyItMatters'],
            },
            description: '3-5 priority metrics to watch during rollback and recovery.',
          },
          insights: {
            type: 'array',
            items: { type: 'string' },
            description: '3-4 sharp operational or customer-retention insights.',
          },
          customerNotice: { type: 'string', description: 'Plain-language status update ready to share with affected customers.' },
        },
        required: ['rootCause', 'rollbackRecommended', 'areasOfOpportunity', 'focusMetrics', 'insights', 'customerNotice'],
      }
    );
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

// 11. Agentforce Autonomous Agent Execution
const agentRunSchema = z.object({
  agentName: z.string().min(2).max(140),
  roleCategory: z.string().max(80),
  instructions: z.string().min(5).max(1200),
  crmSnapshot: z.record(z.string(), z.unknown()),
});

app.post('/api/ai/agent-run', async (req: Request, res: Response) => {
  const parsed = agentRunSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Agentforce run request.' });
    return;
  }
  try {
    const result = await createJsonInteraction<{
      summary: string;
      actionsTaken: string[];
      guardrailCheck: string;
      recommendedFollowUp: string;
    }>(
      `Execute autonomous CRM agent "${parsed.data.agentName}" (${parsed.data.roleCategory}).\nGuardrails & Instructions:\n${parsed.data.instructions}\n\nLive CRM Context:\n${JSON.stringify(parsed.data.crmSnapshot, null, 2)}`,
      'You are an enterprise Agentforce autonomous agent. Produce concrete, grounded actions referencing exact records from the CRM snapshot while enforcing human-in-the-loop guardrails for high-value decisions.',
      {
        type: 'object',
        properties: {
          summary: { type: 'string', description: '2-3 sentence summary of what the agent accomplished.' },
          actionsTaken: {
            type: 'array',
            items: { type: 'string' },
            description: '3-5 specific actions or record recommendations.',
          },
          guardrailCheck: { type: 'string', description: 'Explicit note confirming approval guardrails respected.' },
          recommendedFollowUp: { type: 'string', description: 'Single recommended human review step.' },
        },
        required: ['summary', 'actionsTaken', 'guardrailCheck', 'recommendedFollowUp'],
      }
    );
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

// Allowlisted Documentation & Installer Downloads
const ALLOWED_DOCS = [
  'README.md',
  'CHANGELOG.md',
  'ARCHITECTURE.md',
  'DEPLOYMENT.md',
  'INSTALL.md',
  'ROLLBACK.md',
  'CONTRIBUTING.md',
  'security_spec.md',
];

const ALLOWED_SCRIPTS: Record<string, { file: string; contentType: string }> = {
  'install-mac.sh': { file: 'install-mac.sh', contentType: 'text/x-shellscript; charset=utf-8' },
  'install-windows.ps1': { file: 'install-windows.ps1', contentType: 'text/plain; charset=utf-8' },
};

app.get('/api/docs', (_req: Request, res: Response) => {
  const docs = ALLOWED_DOCS.filter((name) => fs.existsSync(path.resolve(__dirname, name)));
  res.json({ docs });
});

app.get('/api/docs/:name', (req: Request, res: Response) => {
  const name = String(req.params.name || '');
  if (!ALLOWED_DOCS.includes(name)) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  const fullPath = path.resolve(__dirname, name);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Document file unavailable.' });
    return;
  }
  res.type('text/markdown; charset=utf-8').send(fs.readFileSync(fullPath, 'utf-8'));
});

app.get('/api/scripts/:name', (req: Request, res: Response) => {
  const name = String(req.params.name || '');
  const entry = ALLOWED_SCRIPTS[name];
  if (!entry) {
    res.status(404).json({ error: 'Installer script not found.' });
    return;
  }
  const fullPath = path.resolve(__dirname, 'scripts', entry.file);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Installer script unavailable.' });
    return;
  }
  res.setHeader('Content-Type', entry.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${entry.file}"`);
  res.send(fs.readFileSync(fullPath, 'utf-8'));
});

// Safe public URL fetch for Admin Data Exchange link imports
const MAX_LINK_BYTES = 5 * 1024 * 1024; // 5 MB cap

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // carrier-grade NAT
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // private RFC1918
  if (a === 192 && b === 168) return true; // private RFC1918
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const version = net.isIP(ip);
  if (version === 4) return isBlockedIpv4(ip);
  if (version === 6) {
    if (ip === '::' || ip === '::1') return true;
    // Handle IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1)
    if (ip.startsWith('::ffff:')) {
      const tail = ip.slice(7);
      if (net.isIP(tail) === 4) return isBlockedIpv4(tail);
      return true;
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // unique local
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) return true; // link-local
    if (ip.startsWith('ff')) return true; // multicast
    return false;
  }
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    return true;
  }
  return false;
}

const fetchLinkSchema = z.object({
  url: z.string().trim().url().max(2000),
});

app.post('/api/data/fetch-link', async (req: Request, res: Response) => {
  const parsed = fetchLinkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid http:// or https:// link.' });
    return;
  }

  let target: URL;
  try {
    target = new URL(parsed.data.url);
  } catch {
    res.status(400).json({ error: 'Invalid URL format.' });
    return;
  }

  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    res.status(400).json({ error: 'Only public http:// and https:// links are allowed.' });
    return;
  }

  if (target.username || target.password) {
    res.status(400).json({ error: 'Links containing embedded credentials are not allowed.' });
    return;
  }

  const host = target.hostname.replace(/^\[|\]$/g, '');
  if (isBlockedHostname(host)) {
    res.status(400).json({ error: 'Internal or private network links are blocked.' });
    return;
  }

  try {
    if (net.isIP(host)) {
      if (isBlockedIp(host)) {
        res.status(400).json({ error: 'Private or local addresses are not allowed.' });
        return;
      }
    } else {
      const addresses = await dns.lookup(host, { all: true });
      if (!addresses.length || addresses.some((entry) => isBlockedIp(entry.address))) {
        res.status(400).json({ error: 'This link resolves to a restricted or private address.' });
        return;
      }
    }

    const upstream = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': 'LedgerLens-DataExchange/2.4',
        Accept: 'application/json, text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/zip, application/octet-stream, text/plain, */*',
      },
    });

    if (!upstream.ok) {
      res.status(502).json({ error: `Remote server returned HTTP ${upstream.status}.` });
      return;
    }

    const declaredLength = Number(upstream.headers.get('content-length') || 0);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_LINK_BYTES) {
      res.status(413).json({ error: 'Remote file exceeds the 5 MB limit.' });
      return;
    }

    const reader = upstream.body?.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > MAX_LINK_BYTES) {
            await reader.cancel();
            res.status(413).json({ error: 'Remote file exceeds the 5 MB limit.' });
            return;
          }
          chunks.push(value);
        }
      }
    } else {
      const arr = new Uint8Array(await upstream.arrayBuffer());
      if (arr.byteLength > MAX_LINK_BYTES) {
        res.status(413).json({ error: 'Remote file exceeds the 5 MB limit.' });
        return;
      }
      chunks.push(arr);
      totalBytes = arr.byteLength;
    }

    const merged = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    const disposition = upstream.headers.get('content-disposition') || '';
    const matchName = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
    const pathName = target.pathname.split('/').filter(Boolean).pop() || 'imported-data';
    const safeFilename = (matchName?.[1] ? decodeURIComponent(matchName[1]) : pathName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'imported-data';

    res.json({
      filename: safeFilename,
      contentType,
      sizeBytes: totalBytes,
      encoding: 'base64',
      dataBase64: merged.toString('base64'),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to fetch link.';
    if (msg.toLowerCase().includes('redirect')) {
      res.status(400).json({ error: 'Redirecting links are blocked for safety. Please use a direct file link.' });
      return;
    }
    if (msg.toLowerCase().includes('timeout') || msg.toLowerCase().includes('abort')) {
      res.status(504).json({ error: 'Fetching the link timed out after 8 seconds.' });
      return;
    }
    res.status(502).json({ error: 'Could not retrieve data from that public link.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian CRM server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
