import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { asyncBufferFromBlob, parquetReadObjects } from 'hyparquet';
import {
  Archive,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Link2,
  Lock,
  ShieldCheck,
  Table2,
  UploadCloud,
  AlertCircle,
} from 'lucide-react';
import type {
  AccountRecord,
  CampaignItemRecord,
  ChannelMessageRecord,
  ContactRecord,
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
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

type ImportTarget = 'accounts' | 'leads' | 'opportunities' | 'cases' | 'campaigns';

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
  size: number;
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB client-side guard
const MAX_IMPORT_ROWS = 50;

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

function getField(row: Record<string, unknown>, candidates: string[], fallback = ''): string {
  const entries = Object.entries(row);
  for (const name of candidates) {
    const hit = entries.find(([k]) => k.trim().toLowerCase() === name.toLowerCase());
    if (hit && hit[1] !== undefined && hit[1] !== null && String(hit[1]).trim() !== '') {
      return String(hit[1]).trim();
    }
  }
  return fallback;
}

function getNumField(row: Record<string, unknown>, candidates: string[], fallback = 0): number {
  const raw = getField(row, candidates, '');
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
  const [importing, setImporting] = useState(false);
  const [lastImportCount, setLastImportCount] = useState<number | null>(null);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);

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

  const parseArrayBuffer = async (
    buffer: ArrayBuffer,
    filename: string,
    contentType = '',
    fromZip = false
  ) => {
    setParseError(null);
    setLastImportCount(null);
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
          supported.push({ path: relativePath, size: 0 });
        }
      });

      if (!supported.length) {
        setParsedData(null);
        setParseError('This ZIP archive contains no supported data files (.xlsx, .xls, .csv, .json, .parquet).');
        return;
      }

      setZipCache({ archive, name: filename });
      setZipEntries(supported);
      const firstEntry = archive.file(supported[0].path);
      if (firstEntry) {
        const innerBuf = await firstEntry.async('arraybuffer');
        await parseArrayBuffer(innerBuf, supported[0].path, '', true);
      }
      return;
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
      return;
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
      return;
    }

    // Excel (.xlsx, .xls) and delimited (.csv, .tsv)
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) {
      setParseError('No sheets or tabular rows were detected in this file.');
      return;
    }
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], {
      defval: '',
    });
    const rows = rawRows.map((r) => sanitizeRow(r));
    setWorkbookCache(wb);
    setParsedData({
      sourceName: filename,
      formatLabel: ext === '.csv' ? 'CSV' : ext === '.tsv' ? 'TSV' : 'Excel',
      rows,
      columns: collectColumns(rows),
      sheetNames: wb.SheetNames.length > 1 ? wb.SheetNames : undefined,
      selectedSheet: firstSheet,
    });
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
      await parseArrayBuffer(buf, file.name, file.type);
      onNotify(`Loaded ${file.name} for preview.`);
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
      await parseArrayBuffer(buffer, String(data.filename || 'remote-data'), String(data.contentType || ''));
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
    try {
      for (const row of batchRows) {
        if (importTarget === 'accounts') {
          const tierRaw = getField(row, ['tier', 'segment'], 'Mid-Market');
          const healthRaw = getField(row, ['healthStatus', 'health', 'status'], 'Healthy');
          await createAccount(uid, {
            name: getField(row, ['name', 'accountName', 'company', 'account'], 'Imported Account'),
            industry: getField(row, ['industry', 'sector'], 'Technology'),
            tier: (['Enterprise', 'Mid-Market', 'Commercial'].includes(tierRaw) ? tierRaw : 'Mid-Market') as AccountRecord['tier'],
            annualRevenue: Math.max(0, getNumField(row, ['annualRevenue', 'revenue', 'arr', 'amount'], 0)),
            healthStatus: (['Healthy', 'Watch', 'At Risk'].includes(healthRaw) ? healthRaw : 'Healthy') as AccountRecord['healthStatus'],
            churnRisk: Math.min(100, Math.max(0, getNumField(row, ['churnRisk', 'risk'], 20))),
            city: getField(row, ['city'], ''),
            country: getField(row, ['country', 'region'], ''),
            website: getField(row, ['website', 'url', 'domain'], ''),
            aiSummary: getField(row, ['aiSummary', 'summary', 'notes'], `Imported from ${parsedData.sourceName}`),
          });
        } else if (importTarget === 'leads') {
          const sourceRaw = getField(row, ['source', 'leadSource', 'channel'], 'Inbound Web');
          const statusRaw = getField(row, ['status', 'leadStatus'], 'New');
          await createLead(uid, {
            name: getField(row, ['name', 'fullName', 'leadName', 'contact'], 'Imported Lead'),
            company: getField(row, ['company', 'accountName', 'organization'], 'Company'),
            title: getField(row, ['title', 'role', 'jobTitle'], ''),
            email: getField(row, ['email', 'emailAddress'], ''),
            source: (['Inbound Web', 'Partner Referral', 'Executive Event', 'Outbound', 'Product Trial'].includes(sourceRaw)
              ? sourceRaw
              : 'Inbound Web') as LeadRecord['source'],
            status: (['New', 'Working', 'Qualified', 'Disqualified'].includes(statusRaw)
              ? statusRaw
              : 'New') as LeadRecord['status'],
            estimatedValue: Math.max(0, getNumField(row, ['estimatedValue', 'value', 'amount', 'budget'], 0)),
            aiScore: Math.min(100, Math.max(0, getNumField(row, ['aiScore', 'score'], 55))),
            aiRationale: getField(row, ['aiRationale', 'notes', 'summary'], `Imported from ${parsedData.sourceName}`),
          });
        } else if (importTarget === 'opportunities') {
          const stageRaw = getField(row, ['stage', 'dealStage'], 'Discovery');
          const riskRaw = getField(row, ['dealRisk', 'risk'], 'Medium');
          await createOpportunity(uid, {
            accountId: '',
            accountName: getField(row, ['accountName', 'company', 'account'], 'Imported Account'),
            name: getField(row, ['name', 'dealName', 'opportunityName', 'title'], 'Imported Opportunity'),
            stage: (['Qualification', 'Discovery', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost'].includes(stageRaw)
              ? stageRaw
              : 'Discovery') as OpportunityRecord['stage'],
            amount: Math.max(0, getNumField(row, ['amount', 'value', 'arr', 'revenue'], 0)),
            probability: Math.min(100, Math.max(0, getNumField(row, ['probability', 'winRate'], 35))),
            closeDate: getField(row, ['closeDate', 'date'], new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10)),
            nextStep: getField(row, ['nextStep', 'action'], 'Review imported deal details'),
            dealRisk: (['Low', 'Medium', 'High'].includes(riskRaw) ? riskRaw : 'Medium') as OpportunityRecord['dealRisk'],
            aiInsight: getField(row, ['aiInsight', 'notes', 'summary'], `Imported from ${parsedData.sourceName}`),
          });
        } else if (importTarget === 'cases') {
          const priorityRaw = getField(row, ['priority'], 'Medium');
          const statusRaw = getField(row, ['status'], 'New');
          const channelRaw = getField(row, ['channel'], 'Email');
          await createServiceCase(uid, {
            accountId: '',
            accountName: getField(row, ['accountName', 'company', 'account'], 'Customer Account'),
            subject: getField(row, ['subject', 'title', 'name'], 'Imported Support Case'),
            description: getField(row, ['description', 'details', 'notes'], `Imported from ${parsedData.sourceName}`),
            priority: (['Low', 'Medium', 'High', 'Critical'].includes(priorityRaw) ? priorityRaw : 'Medium') as ServiceCaseRecord['priority'],
            status: (['New', 'In Progress', 'Escalated', 'Resolved'].includes(statusRaw) ? statusRaw : 'New') as ServiceCaseRecord['status'],
            channel: (['Email', 'Portal', 'Phone', 'Chat'].includes(channelRaw) ? channelRaw : 'Email') as ServiceCaseRecord['channel'],
            aiResolutionDraft: getField(row, ['aiResolutionDraft', 'resolution'], ''),
          });
        } else {
          const modRaw = getField(row, ['moduleType', 'type'], 'Campaign');
          const statusRaw = getField(row, ['status'], 'Active');
          await createCampaignItem(uid, {
            moduleType: (['Campaign', 'Journey', 'Order', 'Loyalty'].includes(modRaw) ? modRaw : 'Campaign') as CampaignItemRecord['moduleType'],
            name: getField(row, ['name', 'campaignName', 'title'], 'Imported Campaign'),
            channel: getField(row, ['channel'], 'Email'),
            status: (['Draft', 'Active', 'Paused', 'Completed'].includes(statusRaw) ? statusRaw : 'Active') as CampaignItemRecord['status'],
            budgetOrAmount: Math.max(0, getNumField(row, ['budgetOrAmount', 'budget', 'amount', 'value'], 0)),
            metricValue: Math.max(0, getNumField(row, ['metricValue', 'metric', 'count', 'conversions'], 0)),
            metricLabel: getField(row, ['metricLabel'], 'Responses'),
            notes: getField(row, ['notes', 'description'], `Imported from ${parsedData.sourceName}`),
          });
        }
        created++;
      }
      await onRefresh();
      setLastImportCount(created);
      onNotify(`Imported ${created} row${created === 1 ? '' : 's'} into ${importTarget}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Import stopped due to an error.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadExcel = () => {
    setExportingFormat('xlsx');
    try {
      const wb = XLSX.utils.book_new();
      for (const ds of datasets) {
        const ws = XLSX.utils.json_to_sheet(ds.rows.length ? ds.rows : [{ status: 'No records yet' }]);
        XLSX.utils.book_append_sheet(wb, ws, ds.label.slice(0, 31));
      }
      const dateTag = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `ledgerlens-workspace-${dateTag}.xlsx`);
      onNotify('Downloaded full LedgerLens Excel workbook (.xlsx).');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadJson = () => {
    setExportingFormat('json');
    try {
      const payload: Record<string, unknown> = {
        exportedBy: profile.email,
        exportedAt: new Date().toISOString(),
        application: 'LedgerLens',
        version: '2.4.0',
      };
      for (const ds of datasets) {
        payload[ds.key] = ds.rows;
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const dateTag = new Date().toISOString().slice(0, 10);
      triggerDownload(blob, `ledgerlens-backup-${dateTag}.json`);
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
      const manifest = {
        application: 'LedgerLens',
        version: '2.4.0',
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
      triggerDownload(blob, `ledgerlens-archive-${dateTag}.zip`);
      onNotify('Downloaded full LedgerLens ZIP bundle (CSV + JSON + manifest).');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadCsv = (key: string, label: string, rows: Record<string, unknown>[]) => {
    const csv = toCsv(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const dateTag = new Date().toISOString().slice(0, 10);
    triggerDownload(blob, `ledgerlens-${key}-${dateTag}.csv`);
    onNotify(`Exported ${label} (${rows.length} rows) as CSV.`);
  };

  // Strict Admin-only Gate
  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{t.dataExchange.lockedHeading}</h1>
          <p className="text-sm text-slate-600 mt-3 leading-relaxed">
            The <strong>Data Exchange</strong> workspace (bulk upload of Excel, CSV, Parquet, JSON, ZIP, and link files plus full data download) is restricted exclusively to the verified administrator account.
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
        {/* File Upload Zone */}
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
            className={`border-2 border-dashed rounded-xl px-6 py-10 text-center transition-colors cursor-pointer ${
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

        {/* Link Import */}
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
                For safety, only verified public links are allowed (private networks and redirects are blocked), with a 5 MB file limit and 8-second timeout.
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

      {/* Parse Error Alert */}
      {parseError && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{parseError}</span>
        </div>
      )}

      {/* Preview & Import Section */}
      {parsedData && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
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
                <span className="font-mono tabular-nums font-medium text-slate-700">
                  {parsedData.rows.length}
                </span>{' '}
                row{parsedData.rows.length === 1 ? '' : 's'} ·{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700">
                  {parsedData.columns.length}
                </span>{' '}
                column{parsedData.columns.length === 1 ? '' : 's'}
                {parsedData.rows.length > 25 ? ' (showing first 25)' : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <select
                value={importTarget}
                onChange={(e) => setImportTarget(e.target.value as ImportTarget)}
                aria-label="Target CRM dataset"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800"
              >
                <option value="leads">Import to Leads</option>
                <option value="accounts">Import to Accounts</option>
                <option value="opportunities">Import to Opportunities</option>
                <option value="cases">Import to Service Cases</option>
                <option value="campaigns">Import to Campaigns</option>
              </select>
              <button
                onClick={handleBulkImport}
                disabled={importing || !parsedData.rows.length}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                {importing
                  ? 'Importing...'
                  : `Import up to ${Math.min(parsedData.rows.length, MAX_IMPORT_ROWS)} Rows`}
              </button>
            </div>
          </div>

          {/* Optional ZIP inner file selector */}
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

          {/* Optional Excel multi-sheet selector */}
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

          {lastImportCount !== null && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Successfully imported {lastImportCount} record{lastImportCount === 1 ? '' : 's'} into {importTarget}.
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-semibold border-b border-slate-200 w-10">#</th>
                  {parsedData.columns.map((col) => (
                    <th key={col} className="px-3 py-2.5 font-semibold border-b border-slate-200 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parsedData.rows.slice(0, 25).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-400">{idx + 1}</td>
                    {parsedData.columns.map((col) => (
                      <td key={col} className="px-3 py-2 text-slate-700 whitespace-nowrap max-w-[260px] truncate">
                        {String(row[col] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Admin Downloads */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              {t.dataExchange.downloadsTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Export all LedgerLens records as a multi-sheet Excel workbook, JSON backup, ZIP bundle, or individual CSV datasets.
            </p>
          </div>
          <span className="text-[11px] text-slate-500">
            Parquet is supported for upload & preview; exports use .xlsx, .csv, .json, and .zip.
          </span>
        </div>

        {/* Full Workspace Exports */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={handleDownloadExcel}
            disabled={exportingFormat !== null}
            className="text-left p-5 border border-slate-200 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-6 h-6 text-emerald-600 mb-3" />
            <p className="text-sm font-semibold text-slate-900">Excel Workbook (.xlsx)</p>
            <p className="text-xs text-slate-500 mt-1">
              All {datasets.length} CRM tables combined into separate formatted sheets.
            </p>
            <p className="text-xs font-medium text-blue-700 mt-3 inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" />
              {exportingFormat === 'xlsx' ? 'Generating...' : 'Download .xlsx'}
            </p>
          </button>

          <button
            onClick={handleDownloadJson}
            disabled={exportingFormat !== null}
            className="text-left p-5 border border-slate-200 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileJson className="w-6 h-6 text-blue-600 mb-3" />
            <p className="text-sm font-semibold text-slate-900">Full JSON Backup (.json)</p>
            <p className="text-xs text-slate-500 mt-1">
              Structured workspace snapshot compatible with Releases & Rollback restore.
            </p>
            <p className="text-xs font-medium text-blue-700 mt-3 inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" />
              {exportingFormat === 'json' ? 'Generating...' : 'Download .json'}
            </p>
          </button>

          <button
            onClick={() => void handleDownloadZip()}
            disabled={exportingFormat !== null}
            className="text-left p-5 border border-slate-200 rounded-xl hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Archive className="w-6 h-6 text-slate-800 mb-3" />
            <p className="text-sm font-semibold text-slate-900">ZIP Archive (.zip)</p>
            <p className="text-xs text-slate-500 mt-1">
              Contains every dataset in both CSV and JSON folders plus a manifest file.
            </p>
            <p className="text-xs font-medium text-blue-700 mt-3 inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" />
              {exportingFormat === 'zip' ? 'Packing...' : 'Download .zip'}
            </p>
          </button>
        </div>

        {/* Individual CSV Exports */}
        <div className="border-t border-slate-100 pt-5">
          <p className="text-xs font-semibold text-slate-700 mb-3">Individual CSV Downloads</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {datasets.map((ds) => (
              <button
                key={ds.key}
                onClick={() => handleDownloadCsv(ds.key, ds.label, ds.rows)}
                className="flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-900 truncate">{ds.label}</p>
                  <p className="font-mono tabular-nums text-[11px] text-slate-500">{ds.rows.length} rows</p>
                </div>
                <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
