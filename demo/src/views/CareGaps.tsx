import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
  Timer,
} from 'lucide-react'

import { gapLane, gapReviewPacket, gapWorklist } from '../data'
import { formatGapLabel, type GapLaneItem } from '../gap-episode'
import type { ViewId } from '../types'

interface CareGapsProps {
  onNavigate: (view: ViewId) => void
  onOpenEpisode: () => void
}

// Clinical Care Gaps lens. Same product, second lens: the deterministic engine also identifies
// gaps in clinical follow-through (missing / delayed / incomplete action) from grounded
// evidence. This surface renders the engine's illustrative gap worklist (open high-risk gaps,
// avg delay, top alert reason) and closure performance (closed %, median time, top barrier),
// then lists each gap in a care-gap lane. Gaps are HUMAN-REVIEW-ONLY: a clinician decides;
// routing/closure rides the separate gap-closure lane, never the revenue review workflow.
export function CareGaps({ onNavigate, onOpenEpisode }: CareGapsProps) {
  const closedPct = Math.round(gapWorklist.gaps_closed_pct * 100)
  const documentedExceptions = gapLane.filter(item => item.gapStatus === 'exception').length
  const clinicianReviewRequired = gapLane.filter(item => item.gapStatus === 'open' || item.gapStatus === 'routed').length
  const injuryType = formatGapLabel(String(gapReviewPacket.case.metadata.wound_type ?? 'unknown injury'))
  const gapMix = buildGapMix(gapLane)
  const gapMixTotal = gapMix.reduce((sum, item) => sum + item.count, 0)
  const gapMixBackground = buildConicGradient(gapMix, gapMixTotal)
  return (
    <>
      <header className="view-header">
        <div>
          <span className="eyebrow">Clinical care gaps · second lens</span>
          <h1>Close the gaps between the plan and the care.</h1>
          <p>
            The same deterministic engine that reconciles the claim also finds where clinical follow-through stalled —
            missing, delayed, or incomplete action — grounded in the chart. A clinician always decides; the system only surfaces.
          </p>
        </div>
        <span className="governance-health"><HeartPulse size={18} /> Analytics-only · review required</span>
      </header>

      <section className="section-card care-gap-profile">
        <div className="section-heading">
          <div><span className="panel-kicker">Episode profile</span><h2>Gap mix by care category</h2></div>
          <span className="trend-chip">{injuryType}</span>
        </div>
        <div className="care-gap-profile__body">
          <div className="care-gap-donut" style={{ background: gapMixBackground }} aria-label={`Gap mix for ${injuryType}`} role="img">
            <div className="care-gap-donut__center"><strong>{gapMixTotal}</strong><span>gaps</span></div>
          </div>
          <div className="care-gap-profile__copy">
            <p>Grounded findings for this injury type, grouped by the kind of care follow-through that is missing or delayed.</p>
            <div className="care-gap-legend">
              {gapMix.map(item => (
                <div className="care-gap-legend__item" key={item.label}>
                  <span className="care-gap-legend__swatch" style={{ background: item.color }} />
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                  <small>{Math.round((item.count / gapMixTotal) * 100)}%</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="care-gap-dashboards">
        <div className="section-card care-gap-panel">
          <div className="section-heading">
            <div><span className="panel-kicker">Care gap dashboard</span><h2>Open worklist</h2></div>
            <span className="trend-chip" title="Operational rollup, illustrative — computed by the engine, not for clinical decision-making">illustrative</span>
          </div>
          <div className="care-gap-metrics">
            <GapMetric icon={AlertTriangle} tone="urgent" value={String(gapWorklist.open_high_risk_gaps)} label="High-risk open gaps" detail="need clinician attention" />
            <GapMetric icon={ClipboardList} value={String(gapWorklist.total_gaps)} label="Total gaps found" detail="across the episode worklist" />
            <GapMetric icon={Timer} value={`${gapWorklist.avg_expected_window_days.toFixed(1)}d`} label="Avg expected time to action" detail="rule-configured response window" />
          </div>
          <p className="demo-caption">Illustrative operational metric ({gapWorklist.is_estimate ? 'estimate' : 'measured'}) · derived from the engine automation plan, not a clinical determination.</p>
        </div>

        <div className="section-card care-gap-panel">
          <div className="section-heading">
            <div><span className="panel-kicker">Closure performance</span><h2>Gap resolution</h2></div>
            <span className="trend-chip" title="Operational rollup, illustrative">illustrative</span>
          </div>
          <div className="care-gap-metrics">
            <GapMetric icon={CheckCircle2} tone="good" value={`${closedPct}%`} label="Gaps closed" detail="resolved or excepted" />
            <GapMetric icon={ShieldCheck} value={String(documentedExceptions)} label="Documented exceptions" detail="closed with an accepted exception" />
            <GapMetric icon={Stethoscope} value={String(clinicianReviewRequired)} label="Clinician review required" detail="open or routed gaps" />
          </div>
          <p className="demo-caption">Illustrative operational metric ({gapWorklist.is_estimate ? 'estimate' : 'measured'}) · closure decisions are made by clinicians on the gap-closure lane.</p>
        </div>
      </section>

      <section className="section-card care-gap-lane-card">
        <div className="section-heading">
          <div><span className="panel-kicker">Care-gap lane · {gapReviewPacket.provenance.rule_package_id}</span><h2>Grounded gap findings</h2></div>
          <button className="button button--dark" onClick={onOpenEpisode} type="button">Open episode drilldown <ArrowRight size={16} /></button>
        </div>
        <div className="care-gap-lane">
          {gapLane.map(item => (
            <GapLaneRow key={item.findingId} item={item} onOpenEpisode={onOpenEpisode} />
          ))}
        </div>
      </section>

      <div className="care-gap-boundary" role="note">
        <ShieldCheck size={17} />
        <div>
          <strong>Care gaps never touch the claim.</strong>
          <span>Gap findings are routed to the care team or closed with evidence on a separate gap-closure lane — they can never mutate a claim, assign a DRG, or move through the revenue review workflow. <button className="text-button" onClick={() => onNavigate('governance')} type="button">See governance</button></span>
        </div>
      </div>
    </>
  )
}

interface GapMixItem {
  label: string
  count: number
  color: string
}

function buildGapMix(items: GapLaneItem[]): GapMixItem[] {
  const counts = new Map<string, number>()
  for (const item of items) {
    const key = item.gapDomain ?? 'other'
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const colors = ['#147a52', '#c47a5e', '#b9872f', '#705a94']
  return [...counts.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([label, count], index) => ({ label: formatGapLabel(label), count, color: colors[index % colors.length] }))
}

function buildConicGradient(items: GapMixItem[], total: number): string {
  if (total === 0) return '#e6e9e4'
  let cursor = 0
  const stops = items.map(item => {
    const start = (cursor / total) * 100
    cursor += item.count
    const end = (cursor / total) * 100
    return `${item.color} ${start}% ${end}%`
  })
  return `conic-gradient(${stops.join(', ')})`
}

function GapLaneRow({ item, onOpenEpisode }: { item: GapLaneItem; onOpenEpisode: () => void }) {
  return (
    <button className="care-gap-row" onClick={onOpenEpisode} type="button" aria-label={`Open episode for ${item.title}`}>
      <span className={`gap-urgency gap-urgency--${item.alertUrgency ?? 'routine'}`}>{formatGapLabel(item.alertUrgency)}</span>
      <div className="care-gap-row__main">
        <span className="care-gap-row__rule"><Stethoscope size={12} /> {item.ruleId} · {formatGapLabel(item.gapDomain)}</span>
        <strong>{item.title}</strong>
        <small>Expected: {formatGapLabel(item.expectedAction)}{item.timingWindowDays != null ? ` within ${item.timingWindowDays}d` : ''} · {item.confidence}% confidence</small>
      </div>
      <span className={`gap-status gap-status--${item.gapStatus ?? 'open'}`}>{formatGapLabel(item.gapStatus)}</span>
      <ArrowRight size={16} />
    </button>
  )
}

function GapMetric({ icon: Icon, value, label, detail, tone }: { icon: typeof Activity; value: string; label: string; detail: string; tone?: 'urgent' | 'good' }) {
  return (
    <div className={`care-gap-metric${tone ? ` care-gap-metric--${tone}` : ''}`}>
      <Icon size={17} strokeWidth={1.7} />
      <strong>{value}</strong>
      <span>{label}</span>
      <small>{detail}</small>
    </div>
  )
}
