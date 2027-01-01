import React, { useMemo, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import {
  formatCurrency,
  type CurrencyCode,
  type TranscriptExtractionResult,
} from '../../types';
import { extractTranscriptWithAi } from '../../lib/aiApi';

interface HorizonViewProps {
  currency: CurrencyCode;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const SAMPLE_TRANSCRIPT = `AE: Thanks for reviewing the Enterprise Forecasting proposal today, Jordan.
Buyer: Your team impressed our finance lead. Pricing for the core seats works well, though legal wants a SOC2 Type II addendum and data residency clause before we sign.
AE: Understood—I will send both documents by Thursday. If cleared, are you targeting Q1 signature?
Buyer: Yes, assuming procurement approves our multi-year ramp by the 20th.`;

export function HorizonView({ currency, onNotify }: HorizonViewProps) {
  // Feature 1: Live Call Transcript Ingestion
  const [transcript, setTranscript] = useState(SAMPLE_TRANSCRIPT);
  const [extraction, setExtraction] = useState<TranscriptExtractionResult | null>(null);
  const [extracting, setExtracting] = useState(false);

  // Feature 2: Territory & Quota Attainment Simulator
  const [reps, setReps] = useState(12);
  const [quotaPerRep, setQuotaPerRep] = useState(450000);
  const [winRateLift, setWinRateLift] = useState(6);
  const [cycleCompression, setCycleCompression] = useState(14);

  // Feature 3: Usage-Based Billing CPQ Calculator
  const [baseSeats, setBaseSeats] = useState(60);
  const [aiCreditsK, setAiCreditsK] = useState(250);
  const [multiYearDiscount, setMultiYearDiscount] = useState(12);

  // Feature 4: Buyer Intent Feed Thresholds
  const [intentToggles, setIntentToggles] = useState({
    pricingPageRevisit: true,
    securityDocDownload: true,
    execChampionJobChange: true,
    apiSandboxSpike: false,
  });

  const simulator = useMemo(() => {
    const teamTarget = reps * quotaPerRep;
    const projectedAttainmentPct = Math.min(138, 86 + winRateLift * 2.4 + cycleCompression * 0.45);
    const projectedBookings = teamTarget * (projectedAttainmentPct / 100);
    return { teamTarget, projectedAttainmentPct, projectedBookings };
  }, [reps, quotaPerRep, winRateLift, cycleCompression]);

  const cpq = useMemo(() => {
    const seatArr = baseSeats * 95 * 12;
    const usageArr = aiCreditsK * 140;
    const gross = seatArr + usageArr;
    const netArr = gross * (1 - multiYearDiscount / 100);
    return { seatArr, usageArr, gross, netArr };
  }, [baseSeats, aiCreditsK, multiYearDiscount]);

  const handleExtract = async () => {
    if (transcript.trim().length < 20) return;
    setExtracting(true);
    try {
      const res = await extractTranscriptWithAi(transcript);
      setExtraction(res);
      onNotify('Call transcript parsed into structured CRM updates.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Extraction failed.', 'error');
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 mb-1">Next-Horizon Capabilities · Early Access Lab</p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Coming Features
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          Test forward-looking enterprise CRM capabilities designed to automate conversation capture, usage-based quoting, territory planning, and buyer intent routing.
        </p>
      </div>

      {/* 1. Autonomous Call Transcript Ingestion */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium text-blue-700 mb-0.5">01. Autonomous Conversation Intelligence</p>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Meeting Transcript to CRM Sync
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Paste sales call notes to automatically extract stage progression, buyer objections, sentiment, and follow-up actions.
            </p>
          </div>
          <button
            onClick={handleExtract}
            disabled={extracting || transcript.trim().length < 20}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {extracting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {extracting ? 'Extracting...' : 'Extract CRM Updates'}
          </button>
        </div>

        <textarea
          rows={5}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          className="w-full p-3.5 text-xs font-mono leading-relaxed bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
        />

        {extraction && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="grid sm:grid-cols-3 gap-4 pb-3 border-b border-slate-200/80">
              <div>
                <p className="text-[11px] text-slate-500">Suggested Stage</p>
                <p className="text-sm font-semibold text-slate-900">{extraction.suggestedStage}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Buyer Sentiment</p>
                <p className="text-sm font-semibold text-slate-900">{extraction.sentiment}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Probability Adjustment</p>
                <p className="font-mono tabular-nums text-sm font-semibold text-blue-700">
                  {extraction.probabilityDelta >= 0 ? `+${extraction.probabilityDelta}%` : `${extraction.probabilityDelta}%`}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{extraction.summary}</p>
            <div className="grid md:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-slate-900 mb-1.5">Detected Objections</p>
                <ul className="space-y-1 text-slate-600 list-disc pl-4">
                  {extraction.objections.map((o, i) => <li key={i}>{o}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-slate-900 mb-1.5">Recommended Next Steps</p>
                <ul className="space-y-1 text-slate-600 list-disc pl-4">
                  {extraction.nextSteps.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            </div>
            <p className="text-xs text-slate-600 pt-2 border-t border-slate-200/80">
              <span className="font-semibold text-slate-800">Draft Follow-Up:</span> {extraction.recommendedFollowUp}
            </p>
          </div>
        )}
      </section>

      <div className="grid lg:grid-cols-2 gap-6 items-stretch">
        {/* 2. Territory & Quota Attainment Simulator */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div>
            <p className="text-[11px] font-medium text-slate-500 mb-0.5">02. Capacity Planning</p>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Territory & Quota Simulator
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-5">
              Model how headcount, win-rate lift, and faster deal cycles affect quarterly bookings.
            </p>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600">Account Executives</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">{reps}</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={40}
                  value={reps}
                  onChange={(e) => setReps(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600">Annual Quota per Rep</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatCurrency(quotaPerRep, currency)}
                  </span>
                </div>
                <input
                  type="range"
                  min={200000}
                  max={1000000}
                  step={50000}
                  value={quotaPerRep}
                  onChange={(e) => setQuotaPerRep(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600">AI-Assisted Win-Rate Lift</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">+{winRateLift}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={15}
                  value={winRateLift}
                  onChange={(e) => setWinRateLift(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600">Sales Cycle Compression</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">{cycleCompression}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  value={cycleCompression}
                  onChange={(e) => setCycleCompression(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 grid grid-cols-3 gap-3">
            <div>
              <p className="text-[11px] text-slate-500">Team Target</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                {formatCurrency(simulator.teamTarget, currency, true)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Attainment</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-blue-700">
                {simulator.projectedAttainmentPct.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Projected ARR</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-emerald-700">
                {formatCurrency(simulator.projectedBookings, currency, true)}
              </p>
            </div>
          </div>
        </section>

        {/* 3. Usage-Based Billing CPQ Calculator */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div>
            <p className="text-[11px] font-medium text-slate-500 mb-0.5">03. Hybrid Revenue CPQ</p>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Usage-Based Quote Preview
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-5">
              Combine recurring platform seats with metered consumption tiers and multi-year discounting.
            </p>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600">Enterprise Seats ({formatCurrency(95, currency)}/mo)</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">{baseSeats}</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={500}
                  step={10}
                  value={baseSeats}
                  onChange={(e) => setBaseSeats(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600">Metered Automation Units (thousands/yr)</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">{aiCreditsK}k</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={2000}
                  step={50}
                  value={aiCreditsK}
                  onChange={(e) => setAiCreditsK(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600">Multi-Year Commitment Discount</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">{multiYearDiscount}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  value={multiYearDiscount}
                  onChange={(e) => setMultiYearDiscount(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Recurring Seat ARR</span>
              <span className="font-mono tabular-nums text-slate-800">{formatCurrency(cpq.seatArr, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Metered Usage ARR</span>
              <span className="font-mono tabular-nums text-slate-800">{formatCurrency(cpq.usageArr, currency)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 text-sm font-semibold">
              <span className="text-slate-900">Net Annual Contract Value</span>
              <span className="font-mono tabular-nums text-blue-700">{formatCurrency(cpq.netArr, currency)}</span>
            </div>
          </div>
        </section>
      </div>

      {/* 4. Buyer Intent Signal Routing */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <p className="text-[11px] font-medium text-slate-500 mb-0.5">04. Real-Time Intent Signals</p>
        <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
          Signal-Triggered Playbooks
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Configure external buying signals slated for automated account-scoring ingestion.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { key: 'pricingPageRevisit', title: 'Pricing Page Revisit', desc: '3+ sessions within 48 hours' },
            { key: 'securityDocDownload', title: 'Security Whitepaper', desc: 'Trust center SOC2 download' },
            { key: 'execChampionJobChange', title: 'Champion Job Change', desc: 'Former buyer joins new logo' },
            { key: 'apiSandboxSpike', title: 'API Sandbox Spike', desc: 'Trial throughput > 5x baseline' },
          ].map((sig) => {
            const k = sig.key as keyof typeof intentToggles;
            const active = intentToggles[k];
            return (
              <button
                key={sig.key}
                onClick={() =>
                  setIntentToggles((prev) => ({ ...prev, [k]: !prev[k] }))
                }
                className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50/60 border-blue-200'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-semibold text-slate-900">{sig.title}</span>
                  <span className={`text-[11px] font-medium ${active ? 'text-blue-700' : 'text-slate-400'}`}>
                    {active ? 'Enabled' : 'Off'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">{sig.desc}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
