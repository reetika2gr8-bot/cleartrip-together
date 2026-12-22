import { useEffect, useState } from 'react'
import { Check, ChevronDown, CircleAlert } from 'lucide-react'
import { DATES, STAYS } from './engine/data'
import { active, costs, driveHours, gapOf, rupees } from './engine/engine'
import { phrases } from './engine/intent'
import type { AgentState, Trip } from './engine/types'
import { setTrip } from './store'

/** Cleartrip's tick, drawn as a route between two stops. It draws itself while the agent works. */
export const AgentMark = ({ state = 'done', size = 28 }: { state?: AgentState; size?: number }) => (
  <svg className={'mark ' + state} width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
    <rect width="28" height="28" rx="8" fill="#ff501b" />
    <path d="M7 14.500 L12 19.500 L21 9" pathLength="1" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <circle cx="7" cy="14.500" r="2.500" fill="#fff" /><circle className="end" cx="21" cy="9" r="2.500" fill="#fff" />
  </svg>
)

export const AiTag = () => <span className="ai-tag">AI</span>

/** The one place on every screen that says what the agent is doing, or what it needs. */
export function AgentStrip({ state, text, progress, publish }: { state: AgentState; text: string; progress?: number; publish?: boolean }) {
  // The coordinator's agent also shows on friends' phones.
  useEffect(() => { if (publish) setTrip((t) => (t.work?.text === text && t.work.state === state ? t : { ...t, work: { state, text } })) }, [publish, state, text])
  return (
    <div className={'strip ' + state} role="status">
      <AgentMark state={state} />
      <div className="grow"><span className="strip-name">Trip agent <AiTag /></span><p>{text}</p></div>
      {state === 'needs' && <span className="turn">Your turn</span>}
      {state === 'working' && <i className="run"><i style={progress === undefined ? undefined : { transform: `scaleX(${progress})` }} className={progress === undefined ? 'loop' : ''} /></i>}
    </div>
  )
}

export type Step = [doing: string, found: string]

/** Moves through a list of steps at a readable pace. */
export function useSteps(count: number, ms: number) {
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (step >= count) return
    const id = window.setTimeout(() => setStep(step + 1), ms)
    return () => clearTimeout(id)
  }, [step, count, ms])
  return step
}

/** The agent's work as stops on a route: done, current, still to come. */
export const Trail = ({ steps, step, failed }: { steps: Step[]; step: number; failed?: boolean }) => (
  <ol className="trail">{steps.map(([doing, found], i) => (
    <li key={doing} className={i < step ? 'done' : i === step ? (failed ? 'failed' : 'now') : 'next'} aria-current={i === step ? 'step' : undefined}>
      <span className="stop">{i < step ? <Check size={12} strokeWidth={3.5} /> : i === step && failed ? <CircleAlert size={20} /> : null}</span><p>{i < step ? <><small>{doing}</small>{found}</> : doing}</p></li>))}</ol>
)

/** The same trail, folded away once the work is finished. */
export const Worked = ({ steps, title = 'How I worked this out', unsure }: { steps: Step[]; title?: string; unsure?: string }) => (
  <details className="worked"><summary><AgentMark size={22} /><span className="grow">{title}</span><ChevronDown size={18} /></summary>
    <Trail steps={steps} step={steps.length} />{unsure && <p className="unsure"><CircleAlert size={16} /> {unsure}</p>}</details>
)

/** The person's own words, with the parts the agent picked up underlined. */
export const ReadText = ({ text }: { text: string }) => {
  let n = 0
  return <>{phrases(text).map((p, i) => (p.hit ? <mark key={i} style={{ animationDelay: `${n++ * 110}ms` }}>{p.text}</mark> : p.text))}</>
}

export function planSteps(t: Trip): Step[] {
  const d = DATES[t.date ?? 'feb'], gap = gapOf(t), n = active(t).length
  return [
    ['Dates', `${active(t).filter((m) => m.freeDates.includes(t.date ?? 'feb')).length} of ${n} are free on ${d.short}. ${d.moon}`],
    ['Driving', `About ${driveHours(t)} hours across three days, for ${t.places.length} stops`],
    ['Stay', `${STAYS[t.stay].name}: ${t.rechecking ? 'asking about the new rooms' : STAYS[t.stay].checkText.toLowerCase()}`],
    ['Cost', `${rupees(costs(t).total)} split between ${n}, with ${rupees(t.buffer)} each set aside`],
    ['Limits', gap ? `${rupees(gap)} over one traveller's limit` : 'Inside every limit friends have shared'],
  ]
}
