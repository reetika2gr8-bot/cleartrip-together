import { useEffect, useId, useState } from 'react'
import { ArrowLeft, Check, ChevronDown, CircleAlert } from 'lucide-react'
import { DATES, STAYS, TRAINS } from './engine/data'
import { active, costs, askers, driveHours, gapOf, gotSomething, rupees, stayStatus } from './engine/engine'
import { phrases } from './engine/intent'
import type { AgentState, Trip } from './engine/types'
import { setTrip } from './store'

const BIG_STAR = 'M14.5 8.7C16.08 14.17 17.83 15.92 23.3 17.5C17.83 19.08 16.08 20.83 14.5 26.3C12.92 20.83 11.17 19.08 5.699999999999999 17.5C11.17 15.92 12.92 14.17 14.5 8.7Z'
const SMALL_STAR = 'M24.2 4.6C24.81 6.71 25.49 7.39 27.599999999999998 8C25.49 8.61 24.81 9.29 24.2 11.4C23.59 9.29 22.91 8.61 20.8 8C22.91 7.39 23.59 6.71 24.2 4.6Z'

/** Clara's mark: two stars. They twinkle when still, and turn while Clara works. */
export function AgentMark({ state = 'done', size = 28 }: { state?: AgentState; size?: number }) {
  const id = useId()
  return (
    <svg className={'mark ' + state} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs><linearGradient id={id} x1=".05" y1=".05" x2=".95" y2=".95"><stop stopColor="#ffa03c" /><stop offset=".5" stopColor="#ff5a24" /><stop offset="1" stopColor="#f0256b" /></linearGradient></defs>
      <rect width="32" height="32" rx="10" fill={`url(#${id})`} />
      <g fill="#fff" stroke="#fff" strokeLinejoin="round"><path className="star" d={BIG_STAR} strokeWidth="1.200" /><path className="star small" d={SMALL_STAR} strokeWidth=".8" /></g>
    </svg>
  )
}

export const AiTag = () => <span className="ai-tag">AI</span>

/** The one place on every screen that says what the agent is doing, or what it needs. */
export function AgentStrip({ state, text, progress, publish }: { state: AgentState; text: string; progress?: number; publish?: boolean }) {
  // The coordinator's agent also shows on friends' phones.
  useEffect(() => { if (publish) setTrip((t) => (t.work?.text === text && t.work.state === state ? t : { ...t, work: { state, text } })) }, [publish, state, text])
  return (
    <div className={'strip ' + state} role="status">
      <AgentMark state={state} />
      <div className="grow"><span className="strip-name">Clara <AiTag /></span><p>{text}</p></div>
      {state === 'needs' && <span className="turn">Your turn</span>}
      {state === 'working' && <i className="run"><i style={progress === undefined ? undefined : { transform: `scaleX(${progress})` }} className={progress === undefined ? 'loop' : ''} /></i>}
    </div>
  )
}

export const Top = ({ title, onBack, sub, agent }: { title: string; onBack?: () => void; sub?: string; agent?: [state: AgentState, text: string, progress?: number] }) => (<>
  <header className="top">{onBack && <button className="icon-btn" aria-label="Back" onClick={onBack}><ArrowLeft size={22} /></button>}<div className="grow"><h1>{title}</h1>{sub && <p>{sub}</p>}</div></header>
  {agent && <AgentStrip state={agent[0]} text={agent[1]} progress={agent[2]} publish />}
</>)

export const AiPick = () => <span className="suggested">Clara's pick</span>

export type Step = [doing: string, found: string]

/** Moves through a list of steps at a readable pace. */
export function useSteps(count: number, ms: number, skip = false) {
  const [step, setStep] = useState(skip ? count : 0)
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
    ...(askers(t).length ? [['Wishes', `${gotSomething(t).length} of ${askers(t).length} people get something they asked for`] as Step] : []),
    ['Getting there', `${TRAINS[t.train].trip}, ${rupees(TRAINS[t.train].fare)} each both ways`],
    ['Driving', `About ${driveHours(t)} hours across three days, for ${t.places.length} stops`],
    ['Stay', `${STAYS[t.stay].name}: ${t.rechecking ? 'asking about the rooms' : stayStatus(t, t.stay).text.toLowerCase()}`],
    ['Cost', `${rupees(costs(t).total)} split between ${n}, with ${rupees(t.buffer)} each set aside`],
    ['Limits', gap ? `${rupees(gap)} over one traveller's limit` : 'Inside every limit friends have shared'],
  ]
}
