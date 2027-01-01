import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { asyncBufferFromBlob, parquetReadObjects } from 'hyparquet';
import { parquetWriteBuffer } from 'hyparquet-writer';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ClipboardList,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Layers,
  Link2,
  Lock,
  ShieldCheck,
  Table2,
  UploadCloud,
} from 'lucide-react';
import type {
  AccountRecord,
  CampaignItemRecord,
  ChannelMessageRecord,
  ContactRecord,
  DataAuditLogRecord,
  FieldOpItemRecord,
  LeadRecord,
  OpportunityRecord,
  PlatformItemRecord,
  ServiceCaseRecord,
  UserProfile,
  WorkflowRuleRecord,
} from '../../types';
import {
  DESIGNATED_ADMIN_EMAIL,
  createAccount,
  createCampaignItem,
  createLead,
  createOpportunity,
  createServiceCase,
  isDesignatedAdminEmail,
  recordDataAuditLog,
  updateAccount,
  updateCampaignItem,
  updateLead,
  updateOpportunity,
  updateServiceCase,
} from '../../lib/crmService';
import { useLanguage } from '../../lib/i18n';

interface DataExchangeViewProps {
  uid: string;
  profile: UserProfile;
  accounts: AccountRecord[];
  contacts: ContactRecord[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  workflows: WorkflowRuleRecord[];
  campaigns: CampaignItemRecord[];
  fieldOps: FieldOpItemRecord[];
  platformItems: PlatformItemRecord[];
  messages: ChannelMessageRecord[];
  dataAuditLogs: DataAuditLogRecord[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

type ImportTarget = 'accounts' | 'leads' | 'opportunities' | 'cases' | 'campaigns';
type DuplicateMode = 'skip' | 'update' | 'import_all';

interface TargetFieldSpec {
  key: string;
  label: string;
  aliases: string[];
}

interface ParsedDataset {
  sourceName: string;
  formatLabel: string;
  rows: Record<string, unknown>[];
  columns: string[];
  sheetNames?: string[];
  selectedSheet?: string;
}

interface ZipEntryOption {
  path: string;
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_IMPORT_ROWS = 50;

const TARGET_SCHEMAS: Record<ImportTarget, TargetFieldSpec[]> = {
  leads: [
    { key: 'name', label: 'Lead Name', aliases: ['name', 'fullname', 'leadname', 'contact'] },
    { key: 'company', label: 'Company', aliases: ['company', 'organization', 'accountname', 'account'] },
    { key: 'title', label: 'Job Title', aliases: ['title', 'role', 'jobtitle'] },
    { key: 'email', label: 'Email', aliases: ['email', 'emailaddress', 'mail'] },
    { key: 'source', label: 'Source', aliases: ['source', 'leadsource', 'channel'] },
    { key: 'status', label: 'Status', aliases: ['status', 'leadstatus'] },
    { key: 'estimatedValue', label: 'Est. Value', aliases: ['estimatedvalue', 'value', 'amount', 'budget'] },
    { key: 'aiScore', label: 'AI Score', aliases: ['aiscore', 'score'] },
    { key: 'aiRationale', label: 'Notes', aliases: ['airationale', 'notes', 'summary'] },
  ],
  accounts: [
    { key: 'name', label: 'Account Name', aliases: ['name', 'accountname', 'company', 'account'] },
    { key: 'industry', label: 'Industry', aliases: ['industry', 'sector'] },
    { key: 'tier', label: 'Tier', aliases: ['tier', 'segment'] },
    { key: 'annualRevenue', label: 'Annual Revenue', aliases: ['annualrevenue', 'revenue', 'arr', 'amount'] },
    { key: 'healthStatus', label: 'Health Status', aliases: ['healthstatus', 'health', 'status'] },
    { key: 'churnRisk', label: 'Churn Risk %', aliases: ['churnrisk', 'risk'] },
    { key: 'city', label: 'City', aliases: ['city'] },
    { key: 'country', label: 'Country', aliases: ['country', 'region'] },
    { key: 'website', label: 'Website', aliases: ['website', 'url', 'domain'] },
    { key: 'aiSummary', label: 'Summary', aliases: ['aisummary', 'summary', 'notes'] },
  ],
  opportunities: [
    { key: 'name', label: 'Deal Name', aliases: ['name', 'dealname', 'opportunityname', 'title'] },
    { key: 'accountName', label: 'Account', aliases: ['accountname', 'company', 'account'] },
    { key: 'stage', label: 'Stage', aliases: ['stage', 'dealstage'] },
    { key: 'amount', label: 'Amount', aliases: ['amount', 'value', 'arr', 'revenue'] },
    { key: 'probability', label: 'Probability %', aliases: ['probability', 'winrate'] },
    { key: 'closeDate', label: 'Close Date', aliases: ['closedate', 'date'] },
    { key: 'nextStep', label: 'Next Step', aliases: ['nextstep', 'action'] },
    { key: 'dealRisk', label: 'Deal Risk', aliases: ['dealrisk', 'risk'] },
    { key: 'aiInsight', label: 'Insights', aliases: ['aiinsight', 'notes', 'summary'] },
  ],
  cases: [
    { key: 'subject', label: 'Subject', aliases: ['subject', 'title', 'name'] },
    { key: 'accountName', label: 'Account', aliases: ['accountname', 'company', 'account'] },
    { key: 'priority', label: 'Priority', aliases: ['priority', 'severity'] },
    { key: 'status', label: 'Status', aliases: ['status'] },
    { key: 'channel', label: 'Channel', aliases: ['channel'] },
    { key: 'description', label: 'Description', aliases: ['description', 'details', 'notes'] },
    { key: 'aiResolutionDraft', label: 'Resolution', aliases: ['airesolutiondraft', 'resolution'] },
  ],
  campaigns: [
    { key: 'name', label: 'Campaign Name', aliases: ['name', 'campaignname', 'title'] },
    { key: 'moduleType', label: 'Module Type', aliases: ['moduletype', 'type'] },
    { key: 'channel', label: 'Channel', aliases: ['channel'] },
    { key: 'status', label: 'Status', aliases: ['status'] },
    { key: 'budgetOrAmount', label: 'Budget / Amount', aliases: ['budgetoramount', 'budget', 'amount', 'value'] },
    { key: 'metricValue', label: 'Metric Value', aliases: ['metricvalue', 'metric', 'count', 'conversions'] },
    { key: 'metricLabel', label: 'Metric Label', aliases: ['metriclabel', 'label'] },
    { key: 'notes', label: 'Notes', aliases: ['notes', 'description'] },
  ],
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeCell(value: unknown): string | number | boolean {
  if (value === null || value === undefined) return '';
  if (typeof value === 'bigint') {
    const asNum = Number(value);
    return Number.isSafeInteger(asNum) ? asNum : value.toString();
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  return String(value);
}

function sanitizeRow(raw: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(raw)) {
    out[k] = normalizeCell(v);
  }
  return out;
}

function collectColumns(rows: Record<string, unknown>[]): string[] {
  const set = new Set<string>();
  for (const row of rows.slice(0, 100)) {
    for (const key of Object.keys(row)) {
      if (key) set.add(key);
    }
  }
  return Array.from(set).slice(0, 30);
}

function rowsFromUnknownJson(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.map((item) =>
      item && typeof item === 'object' && !Array.isArray(item)
        ? sanitizeRow(item as Record<string, unknown>)
        : { value: normalizeCell(item) }
    );
  }
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    const firstArrayKey = Object.keys(record).find((k) => Array.isArray(record[k]));
    if (firstArrayKey) {
      return rowsFromUnknownJson(record[firstArrayKey]);
    }
    return [sanitizeRow(record)];
  }
  return [{ value: normalizeCell(data) }];
}

function serializeRecords<T extends Record<string, unknown>>(records: T[]): Record<string, unknown>[] {
  return records.map((rec) => {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(rec)) {
      if (key === 'ownerId') continue;
      if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate?: unknown }).toDate === 'function') {
        cleaned[key] = (val as { toDate: () => Date }).toDate().toISOString();
      } else {
        cleaned[key] = normalizeCell(val);
      }
    }
    return cleaned;
  });
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const ws = XLSX.utils.json_to_sheet(rows);
  return XLSX.utils.sheet_to_csv(ws);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseNum(raw: string, fallback = 0): number {
  if (!raw) return fallback;
  const cleaned = Number(raw.replace(/[$,\s%]/g, ''));
  return Number.isFinite(cleaned) ? cleaned : fallback;
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function detectExtension(filename: string, contentType = ''): string {
  const lower = filename.toLowerCase();
  for (const ext of ['.xlsx', '.xls', '.csv', '.tsv', '.json', '.parquet', '.zip']) {
    if (lower.endsWith(ext)) return ext;
  }
  const ct = contentType.toLowerCase();
  if (ct.includes('json')) return '.json';
  if (ct.includes('csv')) return '.csv';
  if (ct.includes('spreadsheetml') || ct.includes('excel')) return '.xlsx';
  if (ct.includes('zip')) return '.zip';
  if (ct.includes('parquet')) return '.parquet';
  return '.csv';
}

function autoBuildMapping(target: ImportTarget, columns: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  const specs = TARGET_SCHEMAS[target];
  for (const spec of specs) {
    const match = columns.find((col) => {
      const norm = col.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      return spec.aliases.some((alias) => norm === alias.replace(/[^a-z0-9]/g, ''));
    });
    map[spec.key] = match || '';
  }
  return map;
}

export function DataExchangeView({
  uid,
  profile,
  accounts,
  contacts,
  leads,
  opportunities,
  cases,
  workflows,
  campaigns,
  fieldOps,
  platformItems,
  messages,
  dataAuditLogs,
  onRefresh,
  onNotify,
}: DataExchangeViewProps) {
  const { t } = useLanguage();
  const isAdmin = isDesignatedAdminEmail(profile.email) && profile.role === 'Admin';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dragActive, setDragActive] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [linkUrl, setLinkUrl] = useState('');
  const [fetchingLink, setFetchingLink] = useState(false);

  const [workbookCache, setWorkbookCache] = useState<XLSX.WorkBook | null>(null);
  const [zipCache, setZipCache] = useState<{ archive: JSZip; name: string } | null>(null);
  const [zipEntries, setZipEntries] = useState<ZipEntryOption[]>([]);
  const [parsedData, setParsedData] = useState<ParsedDataset | null>(null);

  const [importTarget, setImportTarget] = useState<ImportTarget>('leads');
  const [columnMap, setColumnMap] = useState<Record<string, string>>({});
  const [duplicateMode, setDuplicateMode] = useState<DuplicateMode>('skip');
  const [importing, setImporting] = useState(false);
  const [lastImportSummary, setLastImportSummary] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);

  useEffect(() => {
    if (parsedData) {
      setColumnMap(autoBuildMapping(importTarget, parsedData.columns));
    }
  }, [parsedData, importTarget]);

  const datasets = useMemo(
    () => [
      { key: 'accounts', label: 'Accounts', rows: serializeRecords(accounts as unknown as Record<string, unknown>[]) },
      { key: 'contacts', label: 'Contacts', rows: serializeRecords(contacts as unknown as Record<string, unknown>[]) },
      { key: 'leads', label: 'Leads', rows: serializeRecords(leads as unknown as Record<string, unknown>[]) },
      { key: 'opportunities', label: 'Opportunities', rows: serializeRecords(opportunities as unknown as Record<string, unknown>[]) },
      { key: 'cases', label: 'ServiceCases', rows: serializeRecords(cases as unknown as Record<string, unknown>[]) },
      { key: 'workflows', label: 'Workflows', rows: serializeRecords(workflows as unknown as Record<string, unknown>[]) },
      { key: 'campaigns', label: 'Campaigns', rows: serializeRecords(campaigns as unknown as Record<string, unknown>[]) },
      { key: 'fieldOps', label: 'FieldOps', rows: serializeRecords(fieldOps as unknown as Record<string, unknown>[]) },
      { key: 'platformItems', label: 'PlatformItems', rows: serializeRecords(platformItems as unknown as Record<string, unknown>[]) },
      { key: 'messages', label: 'TeamMessages', rows: serializeRecords(messages as unknown as Record<string, unknown>[]) },
    ],
    [accounts, contacts, leads, opportunities, cases, workflows, campaigns, fieldOps, platformItems, messages]
  );

  const totalWorkspaceRows = useMemo(
    () => datasets.reduce((sum, ds) => sum + ds.rows.length, 0),
    [datasets]
  );

  const logAudit = async (
    action: DataAuditLogRecord['action'],
    format: string,
    sourceName: string,
    rowCount: number,
    targetEntity = '',
    duplicatesHandled = 0
  ) => {
    try {
      await recordDataAuditLog(uid, profile.email, {
        action,
        format,
        sourceName,
        targetEntity,
        rowCount,
        duplicatesHandled,
      });
    } catch {
      // Non-fatal audit write failure
    }
  };

  const getMappedValue = (row: Record<string, unknown>, fieldKey: string, fallback = ''): string => {
    const col = columnMap[fieldKey];
    if (!col) return fallback;
    const raw = row[col];
    return raw !== undefined && raw !== null && String(raw).trim() !== '' ? String(raw).trim() : fallback;
  };

  const findDuplicateId = (row: Record<string, unknown>): string | null => {
    if (importTarget === 'leads') {
      const email = getMappedValue(row, 'email').toLowerCase();
      const name = getMappedValue(row, 'name').toLowerCase();
      const company = getMappedValue(row, 'company').toLowerCase();
      const hit = leads.find(
        (l) =>
          (email && l.email.trim().toLowerCase() === email) ||
          (name && company && l.name.trim().toLowerCase() === name && l.company.trim().toLowerCase() === company)
      );
      return hit?.id || null;
    }
    if (importTarget === 'accounts') {
      const name = getMappedValue(row, 'name').toLowerCase();
      const hit = accounts.find((a) => name && a.name.trim().toLowerCase() === name);
      return hit?.id || null;
    }
    if (importTarget === 'opportunities') {
      const name = getMappedValue(row, 'name').toLowerCase();
      const acc = getMappedValue(row, 'accountName').toLowerCase();
      const hit = opportunities.find(
        (o) => name && o.name.trim().toLowerCase() === name && (!acc || o.accountName.trim().toLowerCase() === acc)
      );
      return hit?.id || null;
    }
    if (importTarget === 'cases') {
      const subject = getMappedValue(row, 'subject').toLowerCase();
      const acc = getMappedValue(row, 'accountName').toLowerCase();
      const hit = cases.find(
        (c) =>
          c.status !== 'Resolved' &&
          subject &&
          c.subject.trim().toLowerCase() === subject &&
          (!acc || c.accountName.trim().toLowerCase() === acc)
      );
      return hit?.id || null;
    }
    const name = getMappedValue(row, 'name').toLowerCase();
    const hit = campaigns.find((c) => name && c.name.trim().toLowerCase() === name);
    return hit?.id || null;
  };

  const duplicatePreviewCount = useMemo(() => {
    if (!parsedData) return 0;
    return parsedData.rows.slice(0, MAX_IMPORT_ROWS).filter((r) => Boolean(findDuplicateId(r))).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsedData, importTarget, columnMap, leads, accounts, opportunities, cases, campaigns]);

  const parseArrayBuffer = async (
    buffer: ArrayBuffer,
    filename: string,
    contentType = '',
    fromZip = false
  ): Promise<{ formatLabel: string; rowCount: number } | null> => {
    setParseError(null);
    setLastImportSummary(null);
    if (!fromZip) {
      setZipCache(null);
      setZipEntries([]);
    }
    setWorkbookCache(null);

    const ext = detectExtension(filename, contentType);

    if (ext === '.zip') {
      const archive = await JSZip.loadAsync(buffer);
      const supported: ZipEntryOption[] = [];
      archive.forEach((relativePath, entry) => {
        if (entry.dir) return;
        const lower = relativePath.toLowerCase();
        if (
          lower.endsWith('.csv') ||
          lower.endsWith('.tsv') ||
          lower.endsWith('.json') ||
          lower.endsWith('.xlsx') ||
          lower.endsWith('.xls') ||
          lower.endsWith('.parquet')
        ) {
          supported.push({ path: relativePath });
        }
      });

      if (!supported.length) {
        setParsedData(null);
        setParseError('This ZIP archive contains no supported data files (.xlsx, .xls, .csv, .json, .parquet).');
        return null;
      }

      setZipCache({ archive, name: filename });
      setZipEntries(supported);
      const firstEntry = archive.file(supported[0].path);
      if (firstEntry) {
        const innerBuf = await firstEntry.async('arraybuffer');
        const res = await parseArrayBuffer(innerBuf, supported[0].path, '', true);
        return { formatLabel: 'ZIP', rowCount: res?.rowCount || 0 };
      }
      return { formatLabel: 'ZIP', rowCount: 0 };
    }

    if (ext === '.json') {
      const text = new TextDecoder('utf-8').decode(buffer);
      const json = JSON.parse(text) as unknown;
      const rows = rowsFromUnknownJson(json);
      setParsedData({
        sourceName: filename,
        formatLabel: 'JSON',
        rows,
        columns: collectColumns(rows),
      });
      return { formatLabel: 'JSON', rowCount: rows.length };
    }

    if (ext === '.parquet') {
      const asyncBuf = await asyncBufferFromBlob(new Blob([buffer]));
      const rawRows = await parquetReadObjects({ file: asyncBuf });
      const rows = rawRows.slice(0, 5000).map((r) => sanitizeRow(r as Record<string, unknown>));
      setParsedData({
        sourceName: filename,
        formatLabel: 'Parquet',
        rows,
        columns: collectColumns(rows),
      });
      return { formatLabel: 'Parquet', rowCount: rows.length };
    }

    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) {
      setParseError('No sheets or tabular rows were detected in this file.');
      return null;
    }
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], { defval: '' });
    const rows = rawRows.map((r) => sanitizeRow(r));
    const formatLabel = ext === '.csv' ? 'CSV' : ext === '.tsv' ? 'TSV' : 'Excel';
    setWorkbookCache(wb);
    setParsedData({
      sourceName: filename,
      formatLabel,
      rows,
      columns: collectColumns(rows),
      sheetNames: wb.SheetNames.length > 1 ? wb.SheetNames : undefined,
      selectedSheet: firstSheet,
    });
    return { formatLabel, rowCount: rows.length };
  };

  const handleFileSelected = async (file: File) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      setParseError(`File is ${formatBytes(file.size)}. Please upload files up to 15 MB.`);
      return;
    }
    setParsing(true);
    setParseError(null);
    try {
      const buf = await file.arrayBuffer();
      const parsed = await parseArrayBuffer(buf, file.name, file.type);
      if (parsed) {
        await logAudit('Upload', parsed.formatLabel, file.name, parsed.rowCount);
        await onRefresh();
      }
      onNotify(`Loaded ${file.name} for mapping and preview.`);
    } catch (err) {
      setParsedData(null);
      setParseError(err instanceof Error ? err.message : 'Unable to parse this file format.');
    } finally {
      setParsing(false);
    }
  };

  const handleSwitchSheet = (sheetName: string) => {
    if (!workbookCache || !parsedData) return;
    const sheet = workbookCache.Sheets[sheetName];
    if (!sheet) return;
    const rows = XLSX.utils
      .sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
      .map((r) => sanitizeRow(r));
    setParsedData({
      ...parsedData,
      selectedSheet: sheetName,
      rows,
      columns: collectColumns(rows),
    });
  };

  const handleSelectZipEntry = async (entryPath: string) => {
    if (!zipCache) return;
    const entry = zipCache.archive.file(entryPath);
    if (!entry) return;
    setParsing(true);
    try {
      const innerBuf = await entry.async('arraybuffer');
      await parseArrayBuffer(innerBuf, entryPath, '', true);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Could not read entry from ZIP archive.');
    } finally {
      setParsing(false);
    }
  };

  const handleFetchLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkUrl.trim();
    if (!trimmed) return;
    setFetchingLink(true);
    setParseError(null);
    try {
      const res = await fetch('/api/data/fetch-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not retrieve file from link.');
      }
      const buffer = base64ToArrayBuffer(String(data.dataBase64 || ''));
      const parsed = await parseArrayBuffer(buffer, String(data.filename || 'remote-data'), String(data.contentType || ''));
      if (parsed) {
        await logAudit('Link Fetch', parsed.formatLabel, String(data.filename || trimmed), parsed.rowCount);
        await onRefresh();
      }
      onNotify(`Fetched ${data.filename} (${formatBytes(Number(data.sizeBytes || 0))}).`);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to fetch link.');
      onNotify(err instanceof Error ? err.message : 'Link import failed.', 'error');
    } finally {
      setFetchingLink(false);
    }
  };

  const handleBulkImport = async () => {
    if (!parsedData || !parsedData.rows.length) return;
    const batchRows = parsedData.rows.slice(0, MAX_IMPORT_ROWS);
    setImporting(true);
    let created = 0;
    let updated = 0;
    let skipped = 0;

    try {
      for (const row of batchRows) {
        const dupId = findDuplicateId(row);
        if (dupId && duplicateMode === 'skip') {
          skipped++;
          continue;
        }

        if (importTarget === 'accounts') {
          const tierRaw = getMappedValue(row, 'tier', 'Mid-Market');
          const healthRaw = getMappedValue(row, 'healthStatus', 'Healthy');
          const payload = {
            name: getMappedValue(row, 'name', 'Imported Account'),
            industry: getMappedValue(row, 'industry', 'Technology'),
            tier: (['Enterprise', 'Mid-Market', 'Commercial'].includes(tierRaw) ? tierRaw : 'Mid-Market') as AccountRecord['tier'],
            annualRevenue: Math.max(0, parseNum(getMappedValue(row, 'annualRevenue'), 0)),
            healthStatus: (['Healthy', 'Watch', 'At Risk'].includes(healthRaw) ? healthRaw : 'Healthy') as AccountRecord['healthStatus'],
            churnRisk: Math.min(100, Math.max(0, parseNum(getMappedValue(row, 'churnRisk'), 20))),
            city: getMappedValue(row, 'city'),
            country: getMappedValue(row, 'country'),
            website: getMappedValue(row, 'website'),
            aiSummary: getMappedValue(row, 'aiSummary', `Imported from ${parsedData.sourceName}`),
          };
          if (dupId && duplicateMode === 'update') {
            await updateAccount(dupId, payload);
            updated++;
          } else {
            await createAccount(uid, payload);
            created++;
          }
        } else if (importTarget === 'leads') {
          const sourceRaw = getMappedValue(row, 'source', 'Inbound Web');
          const statusRaw = getMappedValue(row, 'status', 'New');
          const payload = {
            name: getMappedValue(row, 'name', 'Imported Lead'),
            company: getMappedValue(row, 'company', 'Company'),
            title: getMappedValue(row, 'title'),
            email: getMappedValue(row, 'email'),
            source: (['Inbound Web', 'Partner Referral', 'Executive Event', 'Outbound', 'Product Trial'].includes(sourceRaw) ? sourceRaw : 'Inbound Web') as LeadRecord['source'],
            status: (['New', 'Working', 'Qualified', 'Disqualified'].includes(statusRaw) ? statusRaw : 'New') as LeadRecord['status'],
            estimatedValue: Math.max(0, parseNum(getMappedValue(row, 'estimatedValue'), 0)),
            aiScore: Math.min(100, Math.max(0, parseNum(getMappedValue(row, 'aiScore'), 55))),
            aiRationale: getMappedValue(row, 'aiRationale', `Imported from ${parsedData.sourceName}`),
          };
          if (dupId && duplicateMode === 'update') {
            await updateLead(dupId, payload);
            updated++;
          } else {
            await createLead(uid, payload);
            created++;
          }
        } else if (importTarget === 'opportunities') {
          const stageRaw = getMappedValue(row, 'stage', 'Discovery');
          const riskRaw = getMappedValue(row, 'dealRisk', 'Medium');
          const payload = {
            accountId: '',
            accountName: getMappedValue(row, 'accountName', 'Imported Account'),
            name: getMappedValue(row, 'name', 'Imported Opportunity'),
            stage: (['Qualification', 'Discovery', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost'].includes(stageRaw) ? stageRaw : 'Discovery') as OpportunityRecord['stage'],
            amount: Math.max(0, parseNum(getMappedValue(row, 'amount'), 0)),
            probability: Math.min(100, Math.max(0, parseNum(getMappedValue(row, 'probability'), 35))),
            closeDate: getMappedValue(row, 'closeDate', new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10)),
            nextStep: getMappedValue(row, 'nextStep', 'Review imported deal details'),
            dealRisk: (['Low', 'Medium', 'High'].includes(riskRaw) ? riskRaw : 'Medium') as OpportunityRecord['dealRisk'],
            aiInsight: getMappedValue(row, 'aiInsight', `Imported from ${parsedData.sourceName}`),
          };
          if (dupId && duplicateMode === 'update') {
            await updateOpportunity(dupId, payload);
            updated++;
          } else {
            await createOpportunity(uid, payload);
            created++;
          }
        } else if (importTarget === 'cases') {
          const priorityRaw = getMappedValue(row, 'priority', 'Medium');
          const statusRaw = getMappedValue(row, 'status', 'New');
          const channelRaw = getMappedValue(row, 'channel', 'Email');
          const payload = {
            accountId: '',
            accountName: getMappedValue(row, 'accountName', 'Customer Account'),
            subject: getMappedValue(row, 'subject', 'Imported Support Case'),
            description: getMappedValue(row, 'description', `Imported from ${parsedData.sourceName}`),
            priority: (['Low', 'Medium', 'High', 'Critical'].includes(priorityRaw) ? priorityRaw : 'Medium') as ServiceCaseRecord['priority'],
            status: (['New', 'In Progress', 'Escalated', 'Resolved'].includes(statusRaw) ? statusRaw : 'New') as ServiceCaseRecord['status'],
            channel: (['Email', 'Portal', 'Phone', 'Chat'].includes(channelRaw) ? channelRaw : 'Email') as ServiceCaseRecord['channel'],
            aiResolutionDraft: getMappedValue(row, 'aiResolutionDraft'),
          };
          if (dupId && duplicateMode === 'update') {
            await updateServiceCase(dupId, payload);
            updated++;
          } else {
            await createServiceCase(uid, payload);
            created++;
          }
        } else {
          const modRaw = getMappedValue(row, 'moduleType', 'Campaign');
          const statusRaw = getMappedValue(row, 'status', 'Active');
          const payload = {
            moduleType: (['Campaign', 'Journey', 'Order', 'Loyalty'].includes(modRaw) ? modRaw : 'Campaign') as CampaignItemRecord['moduleType'],
            name: getMappedValue(row, 'name', 'Imported Campaign'),
            channel: getMappedValue(row, 'channel', 'Email'),
            status: (['Draft', 'Active', 'Paused', 'Completed'].includes(statusRaw) ? statusRaw : 'Active') as CampaignItemRecord['status'],
            budgetOrAmount: Math.max(0, parseNum(getMappedValue(row, 'budgetOrAmount'), 0)),
            metricValue: Math.max(0, parseNum(getMappedValue(row, 'metricValue'), 0)),
            metricLabel: getMappedValue(row, 'metricLabel', 'Responses'),
            notes: getMappedValue(row, 'notes', `Imported from ${parsedData.sourceName}`),
          };
          if (dupId && duplicateMode === 'update') {
            await updateCampaignItem(dupId, {
              name: payload.name,
              channel: payload.channel,
              status: payload.status,
              budgetOrAmount: payload.budgetOrAmount,
              metricValue: payload.metricValue,
              metricLabel: payload.metricLabel,
              notes: payload.notes,
            });
            updated++;
          } else {
            await createCampaignItem(uid, payload);
            created++;
          }
        }
      }

      const summary = `${created} added, ${updated} updated, ${skipped} duplicate${skipped === 1 ? '' : 's'} skipped in ${importTarget}.`;
      setLastImportSummary(summary);
      await logAudit('Bulk Import', parsedData.formatLabel, parsedData.sourceName, created + updated, importTarget, updated + skipped);
      await onRefresh();
      onNotify(`Import complete: ${summary}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Import stopped due to an error.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadExcel = async () => {
    setExportingFormat('xlsx');
    try {
      const wb = XLSX.utils.book_new();
      for (const ds of datasets) {
        const ws = XLSX.utils.json_to_sheet(ds.rows.length ? ds.rows : [{ status: 'No records yet' }]);
        XLSX.utils.book_append_sheet(wb, ws, ds.label.slice(0, 31));
      }
      const dateTag = new Date().toISOString().slice(0, 10);
      const filename = `ledgerlens-workspace-${dateTag}.xlsx`;
      XLSX.writeFile(wb, filename);
      await logAudit('Export', 'Excel', filename, totalWorkspaceRows, 'all');
      await onRefresh();
      onNotify('Downloaded full LedgerLens Excel workbook (.xlsx).');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadJson = async () => {
    setExportingFormat('json');
    try {
      const payload: Record<string, unknown> = {
        exportedBy: profile.email,
        exportedAt: new Date().toISOString(),
        application: 'LedgerLens',
        version: '3.0.0',
      };
      for (const ds of datasets) {
        payload[ds.key] = ds.rows;
      }
      const dateTag = new Date().toISOString().slice(0, 10);
      const filename = `ledgerlens-backup-${dateTag}.json`;
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      triggerDownload(blob, filename);
      await logAudit('Export', 'JSON', filename, totalWorkspaceRows, 'all');
      await onRefresh();
      onNotify('Downloaded full LedgerLens JSON backup.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadZip = async () => {
    setExportingFormat('zip');
    try {
      const zip = new JSZip();
      const dateTag = new Date().toISOString().slice(0, 10);
      const filename = `ledgerlens-archive-${dateTag}.zip`;
      const manifest = {
        application: 'LedgerLens',
        version: '3.0.0',
        exportedBy: profile.email,
        exportedAt: new Date().toISOString(),
        datasets: datasets.map((d) => ({ name: d.key, rows: d.rows.length })),
      };
      zip.file('manifest.json', JSON.stringify(manifest, null, 2));
      for (const ds of datasets) {
        zip.file(`csv/${ds.key}.csv`, toCsv(ds.rows));
        zip.file(`json/${ds.key}.json`, JSON.stringify(ds.rows, null, 2));
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(blob, filename);
      await logAudit('Export', 'ZIP', filename, totalWorkspaceRows, 'all');
      await onRefresh();
      onNotify('Downloaded full LedgerLens ZIP bundle (CSV + JSON + manifest).');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadParquet = async (dsKey: string, label: string, rows: Record<string, unknown>[]) => {
    setExportingFormat(`parquet-${dsKey}`);
    try {
      const exportRows = rows.length ? rows : [{ status: 'No records' }];
      const columns = collectColumns(exportRows);
      const columnData = columns.map((name) => {
        const values = exportRows.map((r) => r[name]);
        const nonEmpty = values.filter((v) => v !== null && v !== undefined && v !== '');
        const allNumbers = nonEmpty.length > 0 && nonEmpty.every((v) => typeof v === 'number' && Number.isFinite(v));
        if (allNumbers) {
          return {
            name,
            type: 'DOUBLE' as const,
            data: values.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)),
          };
        }
        return {
          name,
          type: 'STRING' as const,
          data: values.map((v) => (v === null || v === undefined ? '' : String(v))),
        };
      });

      const buffer = parquetWriteBuffer({ columnData });
      const dateTag = new Date().toISOString().slice(0, 10);
      const filename = `ledgerlens-${dsKey}-${dateTag}.parquet`;
      triggerDownload(new Blob([buffer], { type: 'application/octet-stream' }), filename);
      await logAudit('Export', 'Parquet', filename, rows.length, dsKey);
      await onRefresh();
      onNotify(`Exported ${label} as binary Apache Parquet (.parquet).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Parquet export failed.', 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadCsv = async (key: string, label: string, rows: Record<string, unknown>[]) => {
    const csv = toCsv(rows);
    const dateTag = new Date().toISOString().slice(0, 10);
    const filename = `ledgerlens-${key}-${dateTag}.csv`;
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename);
    await logAudit('Export', 'CSV', filename, rows.length, key);
    await onRefresh();
    onNotify(`Exported ${label} (${rows.length} rows) as CSV.`);
  };

  const handleDownloadAuditCsv = () => {
    const rows = dataAuditLogs.map((entry) => ({
      timestamp: entry.createdAt && typeof entry.createdAt.toDate === 'function' ? entry.createdAt.toDate().toISOString() : '',
      action: entry.action,
      format: entry.format,
      sourceName: entry.sourceName,
      targetEntity: entry.targetEntity,
      rowCount: entry.rowCount,
      duplicatesHandled: entry.duplicatesHandled,
      actorEmail: entry.actorEmail,
    }));
    const csv = toCsv(rows);
    const dateTag = new Date().toISOString().slice(0, 10);
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `ledgerlens-data-audit-log-${dateTag}.csv`);
    onNotify('Downloaded Data Exchange Audit Log (.csv).');
  };

  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{t.dataExchange.lockedHeading}</h1>
          <p className="text-sm text-slate-600 mt-3 leading-relaxed">
            The <strong>Data Exchange</strong> workspace (bulk upload, column mapping, deduplication, audit log, and multi-format downloads) is restricted exclusively to the verified administrator account.
          </p>
          <div className="mt-6 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs text-slate-700 space-y-1">
            <p>
              <span className="text-slate-500">Signed in as:</span>{' '}
              <span className="font-medium text-slate-900">{profile.email}</span> ({profile.role})
            </p>
            <p>
              <span className="text-slate-500">Authorized Admin:</span>{' '}
              <span className="font-semibold text-slate-900">Jamal Ahmed · {DESIGNATED_ADMIN_EMAIL}</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-1 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> {t.dataExchange.adminOnlyTitle} · {DESIGNATED_ADMIN_EMAIL}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            {t.dataExchange.pageTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {t.dataExchange.pageSubtitle}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-right shrink-0">
          <p className="text-[11px] text-slate-500">Live CRM Records</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
            {totalWorkspaceRows}
          </p>
        </div>
      </div>

      {/* Upload & Link Import Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">{t.dataExchange.uploadTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Supports Excel (.xlsx, .xls), CSV, TSV, JSON, Parquet (.parquet), and ZIP (.zip) up to 15 MB.
              </p>
            </div>
            <UploadCloud className="w-5 h-5 text-blue-600 shrink-0" />
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFileSelected(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={`border-2 border-dashed rounded-xl px-6 py-9 text-center transition-colors cursor-pointer ${
              dragActive
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-300 hover:border-slate-400 bg-slate-50/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.tsv,.json,.parquet,.zip"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileSelected(file);
                e.currentTarget.value = '';
              }}
            />
            <UploadCloud className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-900">
              {parsing ? 'Reading file...' : 'Drop a file here or click to browse'}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">
              .xlsx · .xls · .csv · .json · .parquet · .zip (decoded directly inside your browser)
            </p>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">{t.dataExchange.linkTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Fetch a direct public dataset URL (Excel, CSV, JSON, Parquet, or ZIP).
              </p>
            </div>
            <Link2 className="w-5 h-5 text-blue-600 shrink-0" />
          </div>

          <form onSubmit={handleFetchLink} className="space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <label htmlFor="data-link-input" className="text-xs font-medium text-slate-700 block">
                Direct File URL
              </label>
              <input
                id="data-link-input"
                type="url"
                required
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com/pipeline.csv"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <p className="text-[11px] text-slate-500 leading-relaxed">
                For safety, only verified public links are allowed (private networks and redirects are blocked), with a 5 MB limit and 8-second timeout.
              </p>
            </div>

            <button
              type="submit"
              disabled={fetchingLink || !linkUrl.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Link2 className="w-3.5 h-3.5" />
              {fetchingLink ? 'Fetching Link...' : 'Fetch & Preview'}
            </button>
          </form>
        </section>
      </div>

      {parseError && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{parseError}</span>
        </div>
      )}

      {/* Visual Column Mapper + Duplicate Guard + Preview */}
      {parsedData && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Table2 className="w-4 h-4 text-blue-600 shrink-0" />
                <h2 className="font-display text-base font-semibold text-slate-900 truncate">
                  {parsedData.sourceName}
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Format: <span className="font-medium text-slate-700">{parsedData.formatLabel}</span> ·{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700">{parsedData.rows.length}</span> rows ·{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700">{parsedData.columns.length}</span> columns ·{' '}
                <span className={`font-semibold ${duplicatePreviewCount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {duplicatePreviewCount} duplicate{duplicatePreviewCount === 1 ? '' : 's'} detected in first {Math.min(parsedData.rows.length, MAX_IMPORT_ROWS)} rows
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={importTarget}
                onChange={(e) => setImportTarget(e.target.value as ImportTarget)}
                aria-label="Target CRM dataset"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800"
              >
                <option value="leads">Target: Leads</option>
                <option value="accounts">Target: Accounts</option>
                <option value="opportunities">Target: Opportunities</option>
                <option value="cases">Target: Service Cases</option>
                <option value="campaigns">Target: Campaigns</option>
              </select>

              <select
                value={duplicateMode}
                onChange={(e) => setDuplicateMode(e.target.value as DuplicateMode)}
                aria-label="Duplicate handling strategy"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800"
              >
                <option value="skip">Duplicates: Skip</option>
                <option value="update">Duplicates: Merge / Update</option>
                <option value="import_all">Duplicates: Import Anyway</option>
              </select>

              <button
                onClick={() => void handleBulkImport()}
                disabled={importing || !parsedData.rows.length}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                {importing ? 'Importing...' : `Import up to ${Math.min(parsedData.rows.length, MAX_IMPORT_ROWS)} Rows`}
              </button>
            </div>
          </div>

          {zipCache && zipEntries.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium flex items-center gap-1">
                <Archive className="w-3.5 h-3.5" /> Archive files:
              </span>
              {zipEntries.map((entry) => (
                <button
                  key={entry.path}
                  onClick={() => void handleSelectZipEntry(entry.path)}
                  className={`px-2.5 py-1 rounded-md border cursor-pointer transition-colors ${
                    parsedData.sourceName === entry.path
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {entry.path}
                </button>
              ))}
            </div>
          )}

          {parsedData.sheetNames && parsedData.sheetNames.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Sheets:</span>
              {parsedData.sheetNames.map((sheet) => (
                <button
                  key={sheet}
                  onClick={() => handleSwitchSheet(sheet)}
                  className={`px-2.5 py-1 rounded-md border cursor-pointer transition-colors ${
                    parsedData.selectedSheet === sheet
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {sheet}
                </button>
              ))}
            </div>
          )}

          {/* Visual Column Mapping Grid */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                Visual Column Mapping ({importTarget})
              </p>
              <button
                onClick={() => setColumnMap(autoBuildMapping(importTarget, parsedData.columns))}
                className="text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
              >
                Auto-match columns
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {TARGET_SCHEMAS[importTarget].map((spec) => (
                <label key={spec.key} className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600">{spec.label}</span>
                  <select
                    value={columnMap[spec.key] || ''}
                    onChange={(e) => setColumnMap((prev) => ({ ...prev, [spec.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
                  >
                    <option value="">— Ignore / Default —</option>
                    {parsedData.columns.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          {lastImportSummary && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {lastImportSummary}
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-semibold border-b border-slate-200 w-10">#</th>
                  <th className="px-3 py-2.5 font-semibold border-b border-slate-200 whitespace-nowrap">Match</th>
                  {parsedData.columns.map((col) => (
                    <th key={col} className="px-3 py-2.5 font-semibold border-b border-slate-200 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parsedData.rows.slice(0, 25).map((row, idx) => {
                  const isDup = Boolean(findDuplicateId(row));
                  return (
                    <tr key={idx} className={isDup ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-400">{idx + 1}</td>
                      <td className={`px-3 py-2 text-[11px] font-medium whitespace-nowrap ${isDup ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {isDup ? 'Duplicate' : 'New'}
                      </td>
                      {parsedData.columns.map((col) => (
                        <td key={col} className="px-3 py-2 text-slate-700 whitespace-nowrap max-w-[260px] truncate">
                          {String(row[col] ?? '')}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Admin Downloads (including real Parquet binary export!) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              {t.dataExchange.downloadsTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Export all LedgerLens records as Excel (.xlsx), JSON backup, ZIP archive, Apache Parquet (.parquet), or CSV.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <button
            onClick={() => void handleDownloadExcel()}
            disabled={exportingFormat !== null}
            className="text-left p-4 border border-slate-200 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 mb-2.5" />
            <p className="text-sm font-semibold text-slate-900">Excel (.xlsx)</p>
            <p className="text-xs text-slate-500 mt-1">All {datasets.length} sheets combined.</p>
            <p className="text-xs font-medium text-blue-700 mt-2.5 inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" />
              {exportingFormat === 'xlsx' ? 'Generating...' : 'Download .xlsx'}
            </p>
          </button>

          <button
            onClick={() => void handleDownloadJson()}
            disabled={exportingFormat !== null}
            className="text-left p-4 border border-slate-200 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileJson className="w-5 h-5 text-blue-600 mb-2.5" />
            <p className="text-sm font-semibold text-slate-900">JSON Backup (.json)</p>
            <p className="text-xs text-slate-500 mt-1">Rollback-compatible snapshot.</p>
            <p className="text-xs font-medium text-blue-700 mt-2.5 inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" />
              {exportingFormat === 'json' ? 'Generating...' : 'Download .json'}
            </p>
          </button>

          <button
            onClick={() => void handleDownloadZip()}
            disabled={exportingFormat !== null}
            className="text-left p-4 border border-slate-200 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Archive className="w-5 h-5 text-slate-700 mb-2.5" />
            <p className="text-sm font-semibold text-slate-900">ZIP Bundle (.zip)</p>
            <p className="text-xs text-slate-500 mt-1">CSV + JSON + manifest.</p>
            <p className="text-xs font-medium text-blue-700 mt-2.5 inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" />
              {exportingFormat === 'zip' ? 'Packing...' : 'Download .zip'}
            </p>
          </button>

          <button
            onClick={() => void handleDownloadParquet('opportunities', 'Opportunities', datasets.find((d) => d.key === 'opportunities')?.rows || [])}
            disabled={exportingFormat !== null}
            className="text-left p-4 border border-slate-200 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Database className="w-5 h-5 text-indigo-600 mb-2.5" />
            <p className="text-sm font-semibold text-slate-900">Parquet (.parquet)</p>
            <p className="text-xs text-slate-500 mt-1">Binary columnar export.</p>
            <p className="text-xs font-medium text-blue-700 mt-2.5 inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" />
              {exportingFormat === 'parquet-opportunities' ? 'Encoding...' : 'Deals .parquet'}
            </p>
          </button>
        </div>

        {/* Per-Dataset CSV & Parquet exports */}
        <div className="border-t border-slate-100 pt-5">
          <p className="text-xs font-semibold text-slate-700 mb-3">Individual Dataset Exports (CSV & Parquet)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {datasets.map((ds) => (
              <div
                key={ds.key}
                className="flex flex-col gap-2 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-900 truncate">{ds.label}</p>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500">{ds.rows.length}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => void handleDownloadCsv(ds.key, ds.label, ds.rows)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"
                  >
                    <FileText className="w-3 h-3" /> CSV
                  </button>
                  <button
                    onClick={() => void handleDownloadParquet(ds.key, ds.label, ds.rows)}
                    disabled={exportingFormat !== null}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 rounded hover:bg-slate-100 text-indigo-700 cursor-pointer disabled:opacity-50"
                  >
                    .parquet
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Immutable Admin Data Audit Log */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-slate-600" />
              Data Exchange Audit Trail
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Immutable record of every upload, link fetch, import batch, duplicate resolution, and download.
            </p>
          </div>
          <button
            onClick={handleDownloadAuditCsv}
            disabled={dataAuditLogs.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Download Audit CSV
          </button>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="py-2 px-3 border-b border-slate-200">Action</th>
                <th className="py-2 px-3 border-b border-slate-200">Format</th>
                <th className="py-2 px-3 border-b border-slate-200">File / Source</th>
                <th className="py-2 px-3 border-b border-slate-200">Target</th>
                <th className="py-2 px-3 border-b border-slate-200 text-right">Rows</th>
                <th className="py-2 px-3 border-b border-slate-200 text-right">Duplicates</th>
                <th className="py-2 px-3 border-b border-slate-200">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dataAuditLogs.slice(0, 30).map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70">
                  <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">{entry.action}</td>
                  <td className="py-2 px-3 text-slate-600 whitespace-nowrap">{entry.format}</td>
                  <td className="py-2 px-3 text-slate-700 truncate max-w-[220px]">{entry.sourceName}</td>
                  <td className="py-2 px-3 text-slate-500 whitespace-nowrap">{entry.targetEntity || '—'}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">{entry.rowCount}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500">{entry.duplicatesHandled}</td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {entry.createdAt && typeof entry.createdAt.toDate === 'function'
                      ? entry.createdAt.toDate().toLocaleString()
                      : 'Just now'}
                  </td>
                </tr>
              ))}
              {dataAuditLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 px-3 text-center text-slate-500">
                    No upload or export events logged yet. Every future action is recorded automatically.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
