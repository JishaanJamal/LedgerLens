import { collection, doc, getDocs, limit, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

/**
 * Seeds a realistic, compact enterprise CRM sample dataset (explicit user action only).
 * Never invoked automatically on mount.
 */
export async function seedEnterpriseSampleData(uid: string): Promise<'seeded' | 'already_exists'> {
  const sentinelId = `acc_northstar_${uid.slice(0, 6)}`;
  const existingSnap = await getDocs(
    query(collection(db, 'accounts'), where('ownerId', '==', uid), limit(25))
  );
  if (existingSnap.docs.some((d) => d.id === sentinelId)) {
    return 'already_exists';
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  const accounts = [
    {
      id: `acc_northstar_${uid.slice(0, 6)}`,
      name: 'Northstar Logistics Group',
      industry: 'Supply Chain',
      tier: 'Enterprise',
      annualRevenue: 480000,
      healthStatus: 'Healthy',
      churnRisk: 11,
      city: 'Chicago',
      country: 'United States',
      website: 'northstarlogistics.example',
      aiSummary: 'Strong executive sponsorship and multi-region rollout ahead of schedule. Candidate for predictive freight module upsell.',
    },
    {
      id: `acc_kestrel_${uid.slice(0, 6)}`,
      name: 'Kestrel Financial Systems',
      industry: 'Financial Services',
      tier: 'Enterprise',
      annualRevenue: 620000,
      healthStatus: 'Watch',
      churnRisk: 38,
      city: 'London',
      country: 'United Kingdom',
      website: 'kestrelfin.example',
      aiSummary: 'SSO migration delay triggered escalated ticket. Executive check-in advised prior to Q2 renewal.',
    },
    {
      id: `acc_helios_${uid.slice(0, 6)}`,
      name: 'Helios Medical Devices',
      industry: 'Healthcare',
      tier: 'Mid-Market',
      annualRevenue: 215000,
      healthStatus: 'Healthy',
      churnRisk: 16,
      city: 'Boston',
      country: 'United States',
      website: 'heliosmed.example',
      aiSummary: 'Field service adoption up 28% over last quarter with strong NPS feedback from regional directors.',
    },
    {
      id: `acc_veridian_${uid.slice(0, 6)}`,
      name: 'Veridian Energy Grid',
      industry: 'Energy & Utilities',
      tier: 'Enterprise',
      annualRevenue: 340000,
      healthStatus: 'At Risk',
      churnRisk: 64,
      city: 'Toronto',
      country: 'Canada',
      website: 'veridiangrid.example',
      aiSummary: 'Decreasing weekly admin activity and pending API throughput escalation require immediate stabilization.',
    },
    {
      id: `acc_mercer_${uid.slice(0, 6)}`,
      name: 'Mercer Retail Holdings',
      industry: 'Retail Commerce',
      tier: 'Mid-Market',
      annualRevenue: 145000,
      healthStatus: 'Healthy',
      churnRisk: 14,
      city: 'Seattle',
      country: 'United States',
      website: 'mercerretail.example',
      aiSummary: 'Omnichannel storefront team expanding seats across 14 regional branches.',
    },
  ];

  for (const a of accounts) {
    batch.set(doc(db, 'accounts', a.id), {
      ownerId: uid,
      name: a.name,
      industry: a.industry,
      tier: a.tier,
      annualRevenue: a.annualRevenue,
      healthStatus: a.healthStatus,
      churnRisk: a.churnRisk,
      city: a.city,
      country: a.country,
      website: a.website,
      aiSummary: a.aiSummary,
      createdAt: now,
      updatedAt: now,
    });
  }

  const contacts = [
    {
      id: `cnt_elena_${uid.slice(0, 6)}`,
      accountId: accounts[0].id,
      accountName: accounts[0].name,
      firstName: 'Elena',
      lastName: 'Vasquez',
      title: 'VP of Revenue Operations',
      email: 'elena.vasquez@northstar.example',
      phone: '+1 312-555-0148',
      influence: 'Economic Buyer',
    },
    {
      id: `cnt_marcus_${uid.slice(0, 6)}`,
      accountId: accounts[1].id,
      accountName: accounts[1].name,
      firstName: 'Marcus',
      lastName: 'Thornton',
      title: 'Chief Information Officer',
      email: 'm.thornton@kestrelfin.example',
      phone: '+44 20-7946-0192',
      influence: 'Economic Buyer',
    },
    {
      id: `cnt_priya_${uid.slice(0, 6)}`,
      accountId: accounts[2].id,
      accountName: accounts[2].name,
      firstName: 'Priya',
      lastName: 'Nair',
      title: 'Director of Field Service',
      email: 'pnair@heliosmed.example',
      phone: '+1 617-555-0183',
      influence: 'Champion',
    },
    {
      id: `cnt_david_${uid.slice(0, 6)}`,
      accountId: accounts[3].id,
      accountName: accounts[3].name,
      firstName: 'David',
      lastName: 'Okafor',
      title: 'Head of Cloud Infrastructure',
      email: 'd.okafor@veridiangrid.example',
      phone: '+1 416-555-0129',
      influence: 'Technical Evaluator',
    },
  ];

  for (const { id, ...c } of contacts) {
    batch.set(doc(db, 'contacts', id), {
      ownerId: uid,
      ...c,
      createdAt: now,
      updatedAt: now,
    });
  }

  const leads = [
    {
      id: `lead_soren_${uid.slice(0, 6)}`,
      name: 'Soren Lindqvist',
      company: 'Nordic Freight Cloud',
      title: 'SVP Commercial',
      email: 'soren@nordicfreight.example',
      source: 'Executive Event',
      status: 'Qualified',
      estimatedValue: 185000,
      aiScore: 88,
      aiRationale: 'Executive sponsor engaged directly at summit and requested security review for Q2 deployment.',
    },
    {
      id: `lead_hannah_${uid.slice(0, 6)}`,
      name: 'Hannah Park',
      company: 'Bridgeway BioLabs',
      title: 'Director of Sales Ops',
      email: 'hpark@bridgewaybio.example',
      source: 'Product Trial',
      status: 'Working',
      estimatedValue: 92000,
      aiScore: 76,
      aiRationale: 'High product trial activity across 6 reps; strong conversion signal pending budget confirmation.',
    },
    {
      id: `lead_carlos_${uid.slice(0, 6)}`,
      name: 'Carlos Mendez',
      company: 'Solstice Telecom',
      title: 'Head of Customer Experience',
      email: 'cmendez@solsticetelecom.example',
      source: 'Partner Referral',
      status: 'New',
      estimatedValue: 240000,
      aiScore: 81,
      aiRationale: 'Warm partner introduction tied to active contact center modernization mandate.',
    },
    {
      id: `lead_claire_${uid.slice(0, 6)}`,
      name: 'Claire Bennett',
      company: 'Alder Manufacturing',
      title: 'IT Systems Manager',
      email: 'cbennett@aldermfg.example',
      source: 'Inbound Web',
      status: 'New',
      estimatedValue: 48000,
      aiScore: 54,
      aiRationale: 'Inbound whitepaper request without confirmed buying committee involvement yet.',
    },
    {
      id: `lead_tarik_${uid.slice(0, 6)}`,
      name: 'Tarik Al-Mansoor',
      company: 'Crescent Capital Advisory',
      title: 'Managing Director',
      email: 'tarik@crescentcap.example',
      source: 'Outbound',
      status: 'Working',
      estimatedValue: 310000,
      aiScore: 72,
      aiRationale: 'Senior decision maker replied to ROI brief; awaiting compliance checklist review.',
    },
  ];

  for (const { id, ...l } of leads) {
    batch.set(doc(db, 'leads', id), {
      ownerId: uid,
      ...l,
      createdAt: now,
      updatedAt: now,
    });
  }

  const opportunities = [
    {
      id: `opp_ns_exp_${uid.slice(0, 6)}`,
      accountId: accounts[0].id,
      accountName: accounts[0].name,
      name: 'EMEA Predictive Dispatch Rollout',
      stage: 'Negotiation',
      amount: 320000,
      probability: 80,
      closeDate: '2027-02-18',
      nextStep: 'Finalize multi-year discount schedule with procurement',
      dealRisk: 'Low',
      aiInsight: 'Strong champion alignment and completed security review point to high likelihood of Q1 close.',
    },
    {
      id: `opp_kf_ren_${uid.slice(0, 6)}`,
      accountId: accounts[1].id,
      accountName: accounts[1].name,
      name: 'Global Service Desk Consolidation',
      stage: 'Proposal',
      amount: 450000,
      probability: 55,
      closeDate: '2027-03-12',
      nextStep: 'Resolve open SSO escalation before executive pricing review',
      dealRisk: 'High',
      aiInsight: 'Open high-priority support case introduces renewal friction; coordinate CS and solutions architect.',
    },
    {
      id: `opp_hm_field_${uid.slice(0, 6)}`,
      accountId: accounts[2].id,
      accountName: accounts[2].name,
      name: 'Connected Field Service AI Suite',
      stage: 'Discovery',
      amount: 165000,
      probability: 35,
      closeDate: '2027-04-05',
      nextStep: 'Present diagnostic routing benchmark to VP Operations',
      dealRisk: 'Medium',
      aiInsight: 'Technical fit confirmed; executive sponsor buy-in still required to lock timeline.',
    },
    {
      id: `opp_vg_sec_${uid.slice(0, 6)}`,
      accountId: accounts[3].id,
      accountName: accounts[3].name,
      name: 'Grid Telemetry Renewal & Expansion',
      stage: 'Qualification',
      amount: 210000,
      probability: 20,
      closeDate: '2027-04-28',
      nextStep: 'Run platform stabilization workshop with infra team',
      dealRisk: 'High',
      aiInsight: 'Account health is At Risk; stabilize throughput incident before proposing expansion.',
    },
    {
      id: `opp_mr_pos_${uid.slice(0, 6)}`,
      accountId: accounts[4].id,
      accountName: accounts[4].name,
      name: 'Storefront Analytics Seat Expansion',
      stage: 'Closed Won',
      amount: 138000,
      probability: 100,
      closeDate: '2027-01-12',
      nextStep: 'Complete onboarding kickoff across 14 branch managers',
      dealRisk: 'Low',
      aiInsight: 'Closed ahead of schedule after pilot reduced reporting latency by 42%.',
    },
    {
      id: `opp_ns_ana_${uid.slice(0, 6)}`,
      accountId: accounts[0].id,
      accountName: accounts[0].name,
      name: 'North America Revenue Forecasting',
      stage: 'Proposal',
      amount: 275000,
      probability: 60,
      closeDate: '2027-03-26',
      nextStep: 'Validate ERP connector schema with finance team',
      dealRisk: 'Medium',
      aiInsight: 'Consistent weekly momentum; confirm data governance sign-off next Tuesday.',
    },
  ];

  for (const { id, ...o } of opportunities) {
    batch.set(doc(db, 'opportunities', id), {
      ownerId: uid,
      ...o,
      createdAt: now,
      updatedAt: now,
    });
  }

  const cases = [
    {
      id: `cas_sso_${uid.slice(0, 6)}`,
      accountId: accounts[1].id,
      accountName: accounts[1].name,
      subject: 'SAML SSO Assertion Timeout During Peak Login',
      description: 'Regional traders report intermittent SAML timeouts between 08:00 and 09:00 GMT when authenticating from the London office.',
      priority: 'Critical',
      status: 'Escalated',
      channel: 'Portal',
      aiResolutionDraft: '',
    },
    {
      id: `cas_api_${uid.slice(0, 6)}`,
      accountId: accounts[3].id,
      accountName: accounts[3].name,
      subject: 'Batch Telemetry Sync Throttled Above 12k Events/Min',
      description: 'Automated overnight meter ingestion hits HTTP 429 rate limits before completing the Ontario region backfill.',
      priority: 'High',
      status: 'In Progress',
      channel: 'Email',
      aiResolutionDraft: '',
    },
    {
      id: `cas_exp_${uid.slice(0, 6)}`,
      accountId: accounts[2].id,
      accountName: accounts[2].name,
      subject: 'Custom SLA Export Missing Timezone Offset',
      description: 'Monthly compliance PDF reports render closed ticket timestamps in UTC instead of Eastern Time.',
      priority: 'Medium',
      status: 'New',
      channel: 'Portal',
      aiResolutionDraft: '',
    },
    {
      id: `cas_onb_${uid.slice(0, 6)}`,
      accountId: accounts[4].id,
      accountName: accounts[4].name,
      subject: 'Bulk Role Assignment for 14 Branch Managers',
      description: 'Completed role template setup and verified SSO provisioning for Mercer Retail branch cohort.',
      priority: 'Low',
      status: 'Resolved',
      channel: 'Chat',
      aiResolutionDraft: 'Confirmed all 14 branch managers have been assigned the Regional Manager permission set.',
    },
  ];

  for (const { id, ...c } of cases) {
    batch.set(doc(db, 'cases', id), {
      ownerId: uid,
      ...c,
      createdAt: now,
      updatedAt: now,
    });
  }

  const workflows = [
    {
      id: `wf_high_lead_${uid.slice(0, 6)}`,
      name: 'Route High-Intent Enterprise Leads',
      description: 'Immediately queue an executive brief and assign follow-up when a new lead scores above 75.',
      trigger: 'Lead Created',
      conditionField: 'aiScore',
      conditionOperator: 'greater_than',
      conditionValue: '75',
      actionType: 'Queue AI Brief',
      actionTarget: 'Enterprise AE Desk',
      isActive: true,
      executionCount: 14,
      lastRunSummary: 'Executed: Lead Nordic Freight Cloud scored 88',
    },
    {
      id: `wf_case_esc_${uid.slice(0, 6)}`,
      name: 'Escalate Critical Support Incidents',
      description: 'Flag the account risk level and notify executive leadership when a critical case is escalated.',
      trigger: 'Case Escalated',
      conditionField: 'priority',
      conditionOperator: 'equals',
      conditionValue: 'Critical',
      actionType: 'Escalate to VP',
      actionTarget: 'VP Customer Success & Deal Owner',
      isActive: true,
      executionCount: 6,
      lastRunSummary: 'Executed: Kestrel SAML SSO escalation routed',
    },
    {
      id: `wf_churn_guard_${uid.slice(0, 6)}`,
      name: 'Retention Playbook Trigger',
      description: 'Create an executive retention review task whenever predicted churn risk rises above 50%.',
      trigger: 'Account Health Drop',
      conditionField: 'churnRisk',
      conditionOperator: 'greater_than',
      conditionValue: '50',
      actionType: 'Create Follow-Up Task',
      actionTarget: 'Assigned CSM & RevOps',
      isActive: true,
      executionCount: 3,
      lastRunSummary: 'Queued Approval: Veridian Energy Grid retention task',
    },
    {
      id: `wf_deal_neg_${uid.slice(0, 6)}`,
      name: 'Executive Deal Desk Review',
      description: 'Notify the deal desk when opportunities over $250K enter the Negotiation stage.',
      trigger: 'Deal Stage Changed',
      conditionField: 'amount',
      conditionOperator: 'greater_than',
      conditionValue: '250000',
      actionType: 'Notify Account Owner',
      actionTarget: 'Global Deal Desk',
      isActive: false,
      executionCount: 9,
      lastRunSummary: 'Executed: EMEA Predictive Dispatch Rollout flagged',
    },
  ];

  for (const { id, ...w } of workflows) {
    batch.set(doc(db, 'workflows', id), {
      ownerId: uid,
      ...w,
      createdAt: now,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
    return 'seeded';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'sample_data_seed');
  }
}
