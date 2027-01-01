import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, safeId } from './firebase';
import type {
  AccountRecord,
  CampaignItemRecord,
  ChannelMessageRecord,
  ContactRecord,
  DataAuditAction,
  DataAuditLogRecord,
  FieldOpItemRecord,
  ForecastSnapshotRecord,
  IncidentReportRecord,
  IncidentStatus,
  LeadRecord,
  OpportunityRecord,
  PlatformItemRecord,
  ReleaseSnapshotRecord,
  ReleaseStatus,
  ServiceCaseRecord,
  TeamAccessScope,
  TeamInviteRecord,
  TeamInviteRole,
  TeamInviteStatus,
  UserProfile,
  UserRole,
  UserSettingsRecord,
  WorkflowLogRecord,
  WorkflowRuleRecord,
} from '../types';

function clampStr(value: unknown, max: number, fallback = ''): string {
  const s = typeof value === 'string' ? value.trim() : fallback;
  return s.slice(0, max);
}

function clampNum(value: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, n));
}

export const DESIGNATED_ADMIN_EMAIL = 'jamal.ahmed2@gmail.com';

export function isDesignatedAdminEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === DESIGNATED_ADMIN_EMAIL;
}

// User Profile
export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string
): Promise<UserProfile> {
  const ref = doc(db, 'users', uid);
  const adminMatch = isDesignatedAdminEmail(email);
  const resolvedName = adminMatch ? 'Jamal Ahmed' : clampStr(displayName || 'Executive User', 120, 'Executive User');
  const defaultRole: UserRole = adminMatch ? 'Admin' : 'Revenue Director';
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = { id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) };
      // Ensure designated admin automatically holds Admin role and proper name
      if (adminMatch && (existing.role !== 'Admin' || existing.displayName !== 'Jamal Ahmed')) {
        await updateDoc(ref, {
          displayName: 'Jamal Ahmed',
          role: 'Admin' as UserRole,
          updatedAt: serverTimestamp(),
        });
        return { ...existing, displayName: 'Jamal Ahmed', role: 'Admin' };
      }
      return existing;
    }
    const payload = {
      uid,
      displayName: resolvedName,
      email: clampStr(email, 200, 'user@company.com'),
      role: defaultRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      id: uid,
      uid,
      displayName: payload.displayName,
      email: payload.email,
      role: payload.role,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserProfileRole(
  uid: string,
  displayName: string,
  role: UserRole
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampStr(displayName, 120, 'Executive User'),
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// Settings
export async function loadUserSettings(uid: string): Promise<UserSettingsRecord> {
  const ref = doc(db, 'settings', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<UserSettingsRecord, 'id'>) };
    }
    return {
      id: uid,
      ownerId: uid,
      currency: 'USD',
      fiscalQuarter: 'Q1 2027',
      autonomousApprovalThreshold: 50000,
      autoScoreNewLeads: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `settings/${uid}`);
  }
}

export async function saveUserSettings(
  uid: string,
  settings: Pick<UserSettingsRecord, 'currency' | 'fiscalQuarter' | 'autonomousApprovalThreshold' | 'autoScoreNewLeads'>
): Promise<void> {
  const ref = doc(db, 'settings', uid);
  try {
    const snap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      currency: settings.currency,
      fiscalQuarter: clampStr(settings.fiscalQuarter, 20, 'Q1 2027'),
      autonomousApprovalThreshold: clampNum(settings.autonomousApprovalThreshold, 0, 100000000, 50000),
      autoScoreNewLeads: Boolean(settings.autoScoreNewLeads),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, {
        currency: payload.currency,
        fiscalQuarter: payload.fiscalQuarter,
        autonomousApprovalThreshold: payload.autonomousApprovalThreshold,
        autoScoreNewLeads: payload.autoScoreNewLeads,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `settings/${uid}`);
  }
}

// Generic scoped loader
async function listOwnedCollection<T extends { id: string }>(
  collectionName: string,
  uid: string,
  maxItems = 100
): Promise<T[]> {
  try {
    const q = query(
      collection(db, collectionName),
      where('ownerId', '==', uid),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export const loadAllCrmData = async (uid: string, email?: string | null) => {
  const isAdmin = isDesignatedAdminEmail(email);
  const [
    accounts,
    contacts,
    leads,
    opportunities,
    cases,
    workflows,
    workflowLogs,
    forecasts,
    releases,
    incidents,
    campaigns,
    fieldOps,
    platformItems,
    messages,
    teamInvites,
    dataAuditLogs,
    settings,
  ] = await Promise.all([
    listOwnedCollection<AccountRecord>('accounts', uid, 100),
    listOwnedCollection<ContactRecord>('contacts', uid, 100),
    listOwnedCollection<LeadRecord>('leads', uid, 100),
    listOwnedCollection<OpportunityRecord>('opportunities', uid, 100),
    listOwnedCollection<ServiceCaseRecord>('cases', uid, 100),
    listOwnedCollection<WorkflowRuleRecord>('workflows', uid, 50),
    listOwnedCollection<WorkflowLogRecord>('workflowLogs', uid, 60),
    listOwnedCollection<ForecastSnapshotRecord>('forecasts', uid, 30),
    listOwnedCollection<ReleaseSnapshotRecord>('releases', uid, 40),
    listOwnedCollection<IncidentReportRecord>('incidents', uid, 40),
    listOwnedCollection<CampaignItemRecord>('campaigns', uid, 80),
    listOwnedCollection<FieldOpItemRecord>('fieldOps', uid, 80),
    listOwnedCollection<PlatformItemRecord>('customObjects', uid, 80),
    listOwnedCollection<ChannelMessageRecord>('messages', uid, 100),
    isAdmin ? listOwnedCollection<TeamInviteRecord>('teamInvites', uid, 80) : Promise.resolve([]),
    isAdmin ? listOwnedCollection<DataAuditLogRecord>('dataAuditLogs', uid, 100) : Promise.resolve([]),
    loadUserSettings(uid),
  ]);
  return {
    accounts,
    contacts,
    leads,
    opportunities,
    cases,
    workflows,
    workflowLogs,
    forecasts,
    releases,
    incidents,
    campaigns,
    fieldOps,
    platformItems,
    messages,
    teamInvites,
    dataAuditLogs,
    settings,
  };
};

// Accounts CRUD
export async function createAccount(
  uid: string,
  data: Omit<AccountRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('acc');
  try {
    await setDoc(doc(db, 'accounts', id), {
      ownerId: uid,
      name: clampStr(data.name, 140, 'Untitled Account'),
      industry: clampStr(data.industry, 80, 'Technology'),
      tier: data.tier,
      annualRevenue: clampNum(data.annualRevenue, 0, 100000000000),
      healthStatus: data.healthStatus,
      churnRisk: clampNum(data.churnRisk, 0, 100),
      city: clampStr(data.city, 80),
      country: clampStr(data.country, 80),
      website: clampStr(data.website, 200),
      aiSummary: clampStr(data.aiSummary, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `accounts/${id}`);
  }
}

export async function updateAccount(
  id: string,
  data: Partial<Omit<AccountRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.name !== undefined) clean.name = clampStr(data.name, 140, 'Untitled Account');
  if (data.industry !== undefined) clean.industry = clampStr(data.industry, 80, 'Technology');
  if (data.tier !== undefined) clean.tier = data.tier;
  if (data.annualRevenue !== undefined) clean.annualRevenue = clampNum(data.annualRevenue, 0, 100000000000);
  if (data.healthStatus !== undefined) clean.healthStatus = data.healthStatus;
  if (data.churnRisk !== undefined) clean.churnRisk = clampNum(data.churnRisk, 0, 100);
  if (data.city !== undefined) clean.city = clampStr(data.city, 80);
  if (data.country !== undefined) clean.country = clampStr(data.country, 80);
  if (data.website !== undefined) clean.website = clampStr(data.website, 200);
  if (data.aiSummary !== undefined) clean.aiSummary = clampStr(data.aiSummary, 2000);
  try {
    await updateDoc(doc(db, 'accounts', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `accounts/${id}`);
  }
}

export async function deleteAccount(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'accounts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `accounts/${id}`);
  }
}

// Contacts CRUD
export async function createContact(
  uid: string,
  data: Omit<ContactRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('cnt');
  try {
    await setDoc(doc(db, 'contacts', id), {
      ownerId: uid,
      accountId: clampStr(data.accountId, 128),
      accountName: clampStr(data.accountName, 140),
      firstName: clampStr(data.firstName, 60, 'Unknown'),
      lastName: clampStr(data.lastName, 60, 'Contact'),
      title: clampStr(data.title, 100),
      email: clampStr(data.email, 200),
      phone: clampStr(data.phone, 40),
      influence: data.influence,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contacts/${id}`);
  }
}

export async function deleteContact(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'contacts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `contacts/${id}`);
  }
}

// Leads CRUD
export async function createLead(
  uid: string,
  data: Omit<LeadRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('lead');
  try {
    await setDoc(doc(db, 'leads', id), {
      ownerId: uid,
      name: clampStr(data.name, 120, 'New Lead'),
      company: clampStr(data.company, 140, 'Company'),
      title: clampStr(data.title, 100),
      email: clampStr(data.email, 200),
      source: data.source,
      status: data.status,
      estimatedValue: clampNum(data.estimatedValue, 0, 1000000000),
      aiScore: clampNum(data.aiScore, 0, 100),
      aiRationale: clampStr(data.aiRationale, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leads/${id}`);
  }
}

export async function updateLead(
  id: string,
  data: Partial<Omit<LeadRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.name !== undefined) clean.name = clampStr(data.name, 120, 'New Lead');
  if (data.company !== undefined) clean.company = clampStr(data.company, 140, 'Company');
  if (data.title !== undefined) clean.title = clampStr(data.title, 100);
  if (data.email !== undefined) clean.email = clampStr(data.email, 200);
  if (data.source !== undefined) clean.source = data.source;
  if (data.status !== undefined) clean.status = data.status;
  if (data.estimatedValue !== undefined) clean.estimatedValue = clampNum(data.estimatedValue, 0, 1000000000);
  if (data.aiScore !== undefined) clean.aiScore = clampNum(data.aiScore, 0, 100);
  if (data.aiRationale !== undefined) clean.aiRationale = clampStr(data.aiRationale, 1000);
  try {
    await updateDoc(doc(db, 'leads', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leads/${id}`);
  }
}

export async function deleteLead(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leads', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leads/${id}`);
  }
}

// Convert Lead atomically to Account + Opportunity + Contact
export async function convertLeadToOpportunity(uid: string, lead: LeadRecord): Promise<{
  accountId: string;
  opportunityId: string;
}> {
  const batch = writeBatch(db);
  const accountId = safeId('acc');
  const opportunityId = safeId('opp');
  const contactId = safeId('cnt');
  const [firstName, ...rest] = lead.name.trim().split(/\s+/);
  const lastName = rest.join(' ') || 'Contact';
  const closeDate = new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10);

  batch.set(doc(db, 'accounts', accountId), {
    ownerId: uid,
    name: clampStr(lead.company, 140, 'Converted Account'),
    industry: 'Technology',
    tier: lead.estimatedValue >= 100000 ? 'Enterprise' : lead.estimatedValue >= 40000 ? 'Mid-Market' : 'Commercial',
    annualRevenue: clampNum(lead.estimatedValue, 0, 100000000000),
    healthStatus: 'Healthy',
    churnRisk: 15,
    city: '',
    country: '',
    website: '',
    aiSummary: clampStr(`Converted from lead ${lead.name}. ${lead.aiRationale}`, 2000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'contacts', contactId), {
    ownerId: uid,
    accountId,
    accountName: clampStr(lead.company, 140, 'Converted Account'),
    firstName: clampStr(firstName || 'Primary', 60, 'Primary'),
    lastName: clampStr(lastName, 60, 'Contact'),
    title: clampStr(lead.title, 100),
    email: clampStr(lead.email, 200),
    phone: '',
    influence: 'Champion',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'opportunities', opportunityId), {
    ownerId: uid,
    accountId,
    accountName: clampStr(lead.company, 140, 'Converted Account'),
    name: clampStr(`${lead.company} Platform Expansion`, 160),
    stage: 'Discovery',
    amount: clampNum(lead.estimatedValue, 0, 1000000000),
    probability: 35,
    closeDate,
    nextStep: 'Schedule executive discovery workshop',
    dealRisk: lead.aiScore >= 70 ? 'Low' : lead.aiScore >= 45 ? 'Medium' : 'High',
    aiInsight: clampStr(lead.aiRationale || 'Converted from qualified lead pipeline.', 2000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'leads', lead.id), {
    status: 'Qualified',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { accountId, opportunityId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leads/${lead.id}`);
  }
}

// Opportunities CRUD
export async function createOpportunity(
  uid: string,
  data: Omit<OpportunityRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('opp');
  try {
    await setDoc(doc(db, 'opportunities', id), {
      ownerId: uid,
      accountId: clampStr(data.accountId, 128),
      accountName: clampStr(data.accountName, 140, 'Account'),
      name: clampStr(data.name, 160, 'New Opportunity'),
      stage: data.stage,
      amount: clampNum(data.amount, 0, 1000000000),
      probability: clampNum(data.probability, 0, 100),
      closeDate: clampStr(data.closeDate, 20),
      nextStep: clampStr(data.nextStep, 240),
      dealRisk: data.dealRisk,
      aiInsight: clampStr(data.aiInsight, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `opportunities/${id}`);
  }
}

export async function updateOpportunity(
  id: string,
  data: Partial<Omit<OpportunityRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.accountId !== undefined) clean.accountId = clampStr(data.accountId, 128);
  if (data.accountName !== undefined) clean.accountName = clampStr(data.accountName, 140, 'Account');
  if (data.name !== undefined) clean.name = clampStr(data.name, 160, 'Opportunity');
  if (data.stage !== undefined) clean.stage = data.stage;
  if (data.amount !== undefined) clean.amount = clampNum(data.amount, 0, 1000000000);
  if (data.probability !== undefined) clean.probability = clampNum(data.probability, 0, 100);
  if (data.closeDate !== undefined) clean.closeDate = clampStr(data.closeDate, 20);
  if (data.nextStep !== undefined) clean.nextStep = clampStr(data.nextStep, 240);
  if (data.dealRisk !== undefined) clean.dealRisk = data.dealRisk;
  if (data.aiInsight !== undefined) clean.aiInsight = clampStr(data.aiInsight, 2000);
  try {
    await updateDoc(doc(db, 'opportunities', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `opportunities/${id}`);
  }
}

export async function deleteOpportunity(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'opportunities', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `opportunities/${id}`);
  }
}

// Service Cases CRUD
export async function createServiceCase(
  uid: string,
  data: Omit<ServiceCaseRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('cas');
  try {
    await setDoc(doc(db, 'cases', id), {
      ownerId: uid,
      accountId: clampStr(data.accountId, 128),
      accountName: clampStr(data.accountName, 140, 'Account'),
      subject: clampStr(data.subject, 160, 'Support Case'),
      description: clampStr(data.description, 2000),
      priority: data.priority,
      status: data.status,
      channel: data.channel,
      aiResolutionDraft: clampStr(data.aiResolutionDraft, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cases/${id}`);
  }
}

export async function updateServiceCase(
  id: string,
  data: Partial<Omit<ServiceCaseRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.accountId !== undefined) clean.accountId = clampStr(data.accountId, 128);
  if (data.accountName !== undefined) clean.accountName = clampStr(data.accountName, 140, 'Account');
  if (data.subject !== undefined) clean.subject = clampStr(data.subject, 160, 'Support Case');
  if (data.description !== undefined) clean.description = clampStr(data.description, 2000);
  if (data.priority !== undefined) clean.priority = data.priority;
  if (data.status !== undefined) clean.status = data.status;
  if (data.channel !== undefined) clean.channel = data.channel;
  if (data.aiResolutionDraft !== undefined) clean.aiResolutionDraft = clampStr(data.aiResolutionDraft, 2000);
  try {
    await updateDoc(doc(db, 'cases', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cases/${id}`);
  }
}

export async function deleteServiceCase(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'cases', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cases/${id}`);
  }
}

// Workflows CRUD
export async function createWorkflowRule(
  uid: string,
  data: Omit<WorkflowRuleRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('wf');
  try {
    await setDoc(doc(db, 'workflows', id), {
      ownerId: uid,
      name: clampStr(data.name, 140, 'New Workflow'),
      description: clampStr(data.description, 500),
      trigger: data.trigger,
      conditionField: clampStr(data.conditionField, 80),
      conditionOperator: data.conditionOperator,
      conditionValue: clampStr(data.conditionValue, 120),
      actionType: data.actionType,
      actionTarget: clampStr(data.actionTarget, 160),
      isActive: Boolean(data.isActive),
      executionCount: clampNum(data.executionCount, 0, 1000000),
      lastRunSummary: clampStr(data.lastRunSummary, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workflows/${id}`);
  }
}

export async function updateWorkflowRule(
  id: string,
  data: Partial<Omit<WorkflowRuleRecord, 'id' | 'ownerId' | 'executionCount' | 'lastRunSummary' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.name !== undefined) clean.name = clampStr(data.name, 140, 'Workflow');
  if (data.description !== undefined) clean.description = clampStr(data.description, 500);
  if (data.trigger !== undefined) clean.trigger = data.trigger;
  if (data.conditionField !== undefined) clean.conditionField = clampStr(data.conditionField, 80);
  if (data.conditionOperator !== undefined) clean.conditionOperator = data.conditionOperator;
  if (data.conditionValue !== undefined) clean.conditionValue = clampStr(data.conditionValue, 120);
  if (data.actionType !== undefined) clean.actionType = data.actionType;
  if (data.actionTarget !== undefined) clean.actionTarget = clampStr(data.actionTarget, 160);
  if (data.isActive !== undefined) clean.isActive = Boolean(data.isActive);
  try {
    await updateDoc(doc(db, 'workflows', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workflows/${id}`);
  }
}

export async function recordWorkflowExecution(
  uid: string,
  workflow: WorkflowRuleRecord,
  triggerEvent: string,
  outcome: 'Executed' | 'Skipped' | 'Queued Approval',
  details: string
): Promise<string> {
  const logId = safeId('wfl');
  const nextCount = (workflow.executionCount || 0) + 1;
  const summary = clampStr(`${outcome}: ${triggerEvent}`, 300);
  try {
    // Update rule execution stats first, then log immutable audit trail
    await updateDoc(doc(db, 'workflows', workflow.id), {
      executionCount: clampNum(nextCount, 0, 1000000),
      lastRunSummary: summary,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'workflowLogs', logId), {
      ownerId: uid,
      workflowId: workflow.id,
      workflowName: clampStr(workflow.name, 140, 'Workflow'),
      triggerEvent: clampStr(triggerEvent, 160, 'Simulation'),
      outcome,
      details: clampStr(details, 600),
      createdAt: serverTimestamp(),
    });
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workflowLogs/${logId}`);
  }
}

export async function deleteWorkflowRule(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workflows', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workflows/${id}`);
  }
}

// Forecast Snapshots
export async function saveForecastSnapshot(
  uid: string,
  data: Omit<ForecastSnapshotRecord, 'id' | 'ownerId' | 'createdAt'>
): Promise<string> {
  const id = safeId('frc');
  try {
    await setDoc(doc(db, 'forecasts', id), {
      ownerId: uid,
      title: clampStr(data.title, 140, 'Quarterly Forecast'),
      horizon: clampStr(data.horizon, 60, 'Q1 2027'),
      expectedTotal: clampNum(data.expectedTotal, 0, 100000000000),
      bestCaseTotal: clampNum(data.bestCaseTotal, 0, 100000000000),
      conservativeTotal: clampNum(data.conservativeTotal, 0, 100000000000),
      summary: clampStr(data.summary, 2000),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `forecasts/${id}`);
  }
}

export async function deleteForecastSnapshot(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'forecasts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `forecasts/${id}`);
  }
}

// Releases & Rollback Snapshots
export async function createReleaseSnapshot(
  uid: string,
  allReleases: ReleaseSnapshotRecord[],
  data: Omit<ReleaseSnapshotRecord, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('rel');
  const batch = writeBatch(db);

  for (const prev of allReleases) {
    if (prev.status === 'Active') {
      batch.update(doc(db, 'releases', prev.id), {
        status: 'Previous' as ReleaseStatus,
        updatedAt: serverTimestamp(),
      });
    }
  }

  batch.set(doc(db, 'releases', id), {
    ownerId: uid,
    versionTag: clampStr(data.versionTag, 40, 'v1.0.0'),
    title: clampStr(data.title, 140, 'Release Snapshot'),
    notes: clampStr(data.notes, 1200),
    status: 'Active' as ReleaseStatus,
    accountsCount: clampNum(data.accountsCount, 0, 1000000),
    leadsCount: clampNum(data.leadsCount, 0, 1000000),
    opportunitiesCount: clampNum(data.opportunitiesCount, 0, 1000000),
    casesCount: clampNum(data.casesCount, 0, 1000000),
    workflowsCount: clampNum(data.workflowsCount, 0, 1000000),
    pipelineValue: clampNum(data.pipelineValue, 0, 100000000000),
    openCasesCount: clampNum(data.openCasesCount, 0, 1000000),
    avgChurnRisk: clampNum(data.avgChurnRisk, 0, 100),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `releases/${id}`);
  }
}

export async function rollbackToRelease(
  allReleases: ReleaseSnapshotRecord[],
  targetId: string,
  reasonNote: string
): Promise<void> {
  const batch = writeBatch(db);
  for (const rel of allReleases) {
    if (rel.id === targetId) {
      batch.update(doc(db, 'releases', rel.id), {
        status: 'Active' as ReleaseStatus,
        notes: clampStr(
          reasonNote ? `${rel.notes ? `${rel.notes} · ` : ''}Restored: ${reasonNote}` : rel.notes,
          1200
        ),
        updatedAt: serverTimestamp(),
      });
    } else if (rel.status === 'Active') {
      batch.update(doc(db, 'releases', rel.id), {
        status: 'Rolled Back' as ReleaseStatus,
        updatedAt: serverTimestamp(),
      });
    }
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `releases/${targetId}`);
  }
}

export async function deleteReleaseSnapshot(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'releases', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `releases/${id}`);
  }
}

// Incident Reports & Opportunity Insights
export async function createIncidentReport(
  uid: string,
  data: Omit<IncidentReportRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('inc');
  try {
    await setDoc(doc(db, 'incidents', id), {
      ownerId: uid,
      releaseVersion: clampStr(data.releaseVersion, 40),
      title: clampStr(data.title, 160, 'Operational Issue'),
      severity: data.severity,
      area: clampStr(data.area, 80),
      description: clampStr(data.description, 2000),
      rootCause: clampStr(data.rootCause, 1200),
      areasOfOpportunity: clampStr(data.areasOfOpportunity, 2000),
      focusMetricsSummary: clampStr(data.focusMetricsSummary, 2000),
      insights: clampStr(data.insights, 2000),
      customerNotice: clampStr(data.customerNotice, 1500),
      status: data.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `incidents/${id}`);
  }
}

export async function updateIncidentStatus(
  id: string,
  status: IncidentStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'incidents', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `incidents/${id}`);
  }
}

export async function deleteIncidentReport(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'incidents', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `incidents/${id}`);
  }
}

// Restore workspace backup JSON safely (creates/updates owned records from snapshot)
export async function restoreWorkspaceBackup(
  uid: string,
  backup: {
    accounts?: Array<Record<string, unknown>>;
    leads?: Array<Record<string, unknown>>;
    opportunities?: Array<Record<string, unknown>>;
    cases?: Array<Record<string, unknown>>;
    workflows?: Array<Record<string, unknown>>;
  }
): Promise<number> {
  let restored = 0;
  for (const a of (backup.accounts || []).slice(0, 25)) {
    await createAccount(uid, {
      name: String(a.name || 'Account'),
      industry: String(a.industry || 'Technology'),
      tier: (['Enterprise', 'Mid-Market', 'Commercial'].includes(String(a.tier)) ? a.tier : 'Mid-Market') as AccountRecord['tier'],
      annualRevenue: Number(a.annualRevenue) || 0,
      healthStatus: (['Healthy', 'Watch', 'At Risk'].includes(String(a.healthStatus)) ? a.healthStatus : 'Healthy') as AccountRecord['healthStatus'],
      churnRisk: Number(a.churnRisk) || 0,
      city: String(a.city || ''),
      country: String(a.country || ''),
      website: String(a.website || ''),
      aiSummary: String(a.aiSummary || ''),
    });
    restored++;
  }
  for (const l of (backup.leads || []).slice(0, 25)) {
    await createLead(uid, {
      name: String(l.name || 'Lead'),
      company: String(l.company || 'Company'),
      title: String(l.title || ''),
      email: String(l.email || ''),
      source: (['Inbound Web', 'Partner Referral', 'Executive Event', 'Outbound', 'Product Trial'].includes(String(l.source)) ? l.source : 'Inbound Web') as LeadRecord['source'],
      status: (['New', 'Working', 'Qualified', 'Disqualified'].includes(String(l.status)) ? l.status : 'New') as LeadRecord['status'],
      estimatedValue: Number(l.estimatedValue) || 0,
      aiScore: Number(l.aiScore) || 50,
      aiRationale: String(l.aiRationale || ''),
    });
    restored++;
  }
  for (const o of (backup.opportunities || []).slice(0, 25)) {
    await createOpportunity(uid, {
      accountId: '',
      accountName: String(o.accountName || 'Account'),
      name: String(o.name || 'Opportunity'),
      stage: (['Qualification', 'Discovery', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost'].includes(String(o.stage)) ? o.stage : 'Discovery') as OpportunityRecord['stage'],
      amount: Number(o.amount) || 0,
      probability: Number(o.probability) || 35,
      closeDate: String(o.closeDate || ''),
      nextStep: String(o.nextStep || ''),
      dealRisk: (['Low', 'Medium', 'High'].includes(String(o.dealRisk)) ? o.dealRisk : 'Medium') as OpportunityRecord['dealRisk'],
      aiInsight: String(o.aiInsight || ''),
    });
    restored++;
  }
  return restored;
}

// Campaigns, Journeys, Orders & Loyalty CRUD (/campaigns)
export async function createCampaignItem(
  uid: string,
  data: Omit<CampaignItemRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('cmp');
  try {
    await setDoc(doc(db, 'campaigns', id), {
      ownerId: uid,
      moduleType: data.moduleType,
      name: clampStr(data.name, 140, 'New Item'),
      channel: clampStr(data.channel, 60),
      status: data.status,
      budgetOrAmount: clampNum(data.budgetOrAmount, 0, 1000000000),
      metricValue: clampNum(data.metricValue, 0, 1000000000),
      metricLabel: clampStr(data.metricLabel, 60),
      notes: clampStr(data.notes, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `campaigns/${id}`);
  }
}

export async function updateCampaignItem(
  id: string,
  data: Partial<Omit<CampaignItemRecord, 'id' | 'ownerId' | 'moduleType' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.name !== undefined) clean.name = clampStr(data.name, 140, 'Item');
  if (data.channel !== undefined) clean.channel = clampStr(data.channel, 60);
  if (data.status !== undefined) clean.status = data.status;
  if (data.budgetOrAmount !== undefined) clean.budgetOrAmount = clampNum(data.budgetOrAmount, 0, 1000000000);
  if (data.metricValue !== undefined) clean.metricValue = clampNum(data.metricValue, 0, 1000000000);
  if (data.metricLabel !== undefined) clean.metricLabel = clampStr(data.metricLabel, 60);
  if (data.notes !== undefined) clean.notes = clampStr(data.notes, 1000);
  try {
    await updateDoc(doc(db, 'campaigns', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `campaigns/${id}`);
  }
}

export async function deleteCampaignItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'campaigns', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `campaigns/${id}`);
  }
}

// Territories, Partners, Knowledge Articles & Field Work Orders CRUD (/fieldOps)
export async function createFieldOpItem(
  uid: string,
  data: Omit<FieldOpItemRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('fop');
  try {
    await setDoc(doc(db, 'fieldOps', id), {
      ownerId: uid,
      moduleType: data.moduleType,
      name: clampStr(data.name, 160, 'New Record'),
      regionOrCategory: clampStr(data.regionOrCategory, 80),
      ownerName: clampStr(data.ownerName, 100),
      status: data.status,
      targetValue: clampNum(data.targetValue, 0, 1000000000),
      details: clampStr(data.details, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `fieldOps/${id}`);
  }
}

export async function updateFieldOpItem(
  id: string,
  data: Partial<Omit<FieldOpItemRecord, 'id' | 'ownerId' | 'moduleType' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.name !== undefined) clean.name = clampStr(data.name, 160, 'Record');
  if (data.regionOrCategory !== undefined) clean.regionOrCategory = clampStr(data.regionOrCategory, 80);
  if (data.ownerName !== undefined) clean.ownerName = clampStr(data.ownerName, 100);
  if (data.status !== undefined) clean.status = data.status;
  if (data.targetValue !== undefined) clean.targetValue = clampNum(data.targetValue, 0, 1000000000);
  if (data.details !== undefined) clean.details = clampStr(data.details, 2000);
  try {
    await updateDoc(doc(db, 'fieldOps', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `fieldOps/${id}`);
  }
}

export async function deleteFieldOpItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'fieldOps', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `fieldOps/${id}`);
  }
}

// Agentforce Agents, Custom Objects & Integrations CRUD (/customObjects)
export async function createPlatformItem(
  uid: string,
  data: Omit<PlatformItemRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('plt');
  try {
    await setDoc(doc(db, 'customObjects', id), {
      ownerId: uid,
      moduleType: data.moduleType,
      name: clampStr(data.name, 140, 'New Component'),
      category: clampStr(data.category, 80),
      status: data.status,
      configSummary: clampStr(data.configSummary, 1200),
      runsCount: clampNum(data.runsCount, 0, 1000000),
      lastOutput: clampStr(data.lastOutput, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `customObjects/${id}`);
  }
}

export async function updatePlatformItem(
  id: string,
  data: Partial<Omit<PlatformItemRecord, 'id' | 'ownerId' | 'moduleType' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.name !== undefined) clean.name = clampStr(data.name, 140, 'Component');
  if (data.category !== undefined) clean.category = clampStr(data.category, 80);
  if (data.status !== undefined) clean.status = data.status;
  if (data.configSummary !== undefined) clean.configSummary = clampStr(data.configSummary, 1200);
  if (data.runsCount !== undefined) clean.runsCount = clampNum(data.runsCount, 0, 1000000);
  if (data.lastOutput !== undefined) clean.lastOutput = clampStr(data.lastOutput, 2000);
  try {
    await updateDoc(doc(db, 'customObjects', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `customObjects/${id}`);
  }
}

export async function deletePlatformItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customObjects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `customObjects/${id}`);
  }
}

// Team Collaboration Channels CRUD (/messages - immutable messages)
export async function createChannelMessage(
  uid: string,
  data: Omit<ChannelMessageRecord, 'id' | 'ownerId' | 'createdAt'>
): Promise<string> {
  const id = safeId('msg');
  try {
    await setDoc(doc(db, 'messages', id), {
      ownerId: uid,
      channel: data.channel,
      senderName: clampStr(data.senderName, 120, 'Team Member'),
      recordRef: clampStr(data.recordRef, 160),
      body: clampStr(data.body, 1500),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `messages/${id}`);
  }
}

export async function deleteChannelMessage(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'messages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `messages/${id}`);
  }
}

// Team Invites & Read-Only Auditor Access Grants (/teamInvites - Admin only)
export async function createTeamInvite(
  uid: string,
  data: {
    email: string;
    displayName: string;
    role: TeamInviteRole;
    accessScope: TeamAccessScope;
    status?: TeamInviteStatus;
    notes?: string;
  }
): Promise<string> {
  const id = safeId('inv');
  try {
    await setDoc(doc(db, 'teamInvites', id), {
      ownerId: uid,
      email: clampStr(data.email.toLowerCase(), 200, 'member@company.com'),
      displayName: clampStr(data.displayName, 120, 'Team Member'),
      role: data.role,
      accessScope: data.accessScope,
      status: data.status || 'Pending',
      notes: clampStr(data.notes || '', 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teamInvites/${id}`);
  }
}

export async function updateTeamInvite(
  id: string,
  data: Partial<Pick<TeamInviteRecord, 'displayName' | 'role' | 'accessScope' | 'status' | 'notes'>>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.displayName !== undefined) clean.displayName = clampStr(data.displayName, 120, 'Team Member');
  if (data.role !== undefined) clean.role = data.role;
  if (data.accessScope !== undefined) clean.accessScope = data.accessScope;
  if (data.status !== undefined) clean.status = data.status;
  if (data.notes !== undefined) clean.notes = clampStr(data.notes, 500);
  try {
    await updateDoc(doc(db, 'teamInvites', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teamInvites/${id}`);
  }
}

export async function deleteTeamInvite(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teamInvites', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teamInvites/${id}`);
  }
}

// Immutable Admin Data Exchange Audit Log (/dataAuditLogs - Admin only)
export async function recordDataAuditLog(
  uid: string,
  actorEmail: string,
  data: {
    action: DataAuditAction;
    format: string;
    sourceName: string;
    targetEntity?: string;
    rowCount: number;
    duplicatesHandled?: number;
  }
): Promise<string> {
  const id = safeId('aud');
  try {
    await setDoc(doc(db, 'dataAuditLogs', id), {
      ownerId: uid,
      action: data.action,
      format: clampStr(data.format, 40, 'File'),
      sourceName: clampStr(data.sourceName, 180, 'dataset'),
      targetEntity: clampStr(data.targetEntity || '', 60),
      rowCount: clampNum(data.rowCount, 0, 1000000),
      duplicatesHandled: clampNum(data.duplicatesHandled || 0, 0, 1000000),
      actorEmail: clampStr(actorEmail, 200, DESIGNATED_ADMIN_EMAIL),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `dataAuditLogs/${id}`);
  }
}

