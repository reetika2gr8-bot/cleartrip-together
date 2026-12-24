import { useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronDown, CircleAlert } from 'lucide-react'
import { DATES, STAYS, TRAINS } from './engine/data'
import { active, costs, driveHours, gapOf, rupees, stayStatus, wishMet } from './engine/engine'
import { phrases } from './engine/intent'
import type { AgentState, Trip } from './engine/types'
import { getTrip, setTrip } from './store'

const BIG_STAR = 'M13.5 6C15.42 13.97 17.53 16.08 25.5 18C17.53 19.92 15.42 22.03 13.5 30C11.58 22.03 9.47 19.92 1.5 18C9.47 16.08 11.58 13.97 13.5 6Z'
const SMALL_STAR = 'M25.5 1.7999999999999998C26.30 5.12 27.18 6.00 30.5 6.8C27.18 7.60 26.30 8.48 25.5 11.8C24.70 8.48 23.82 7.60 20.5 6.8C23.82 6.00 24.70 5.12 25.5 1.7999999999999998Z'

/** Clara's mark: two stars. They twinkle when still, and turn while Clara works. */
export function AgentMark({ state = 'done', size = 28 }: { state?: AgentState; size?: number }) {
  const id = useId()
  return (
    <svg className={'mark ' + state} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="3" y1="3" x2="29" y2="29"><stop stopColor="#ffa03c" /><stop offset=".5" stopColor="#ff5a24" /><stop offset="1" stopColor="#f0256b" /></linearGradient></defs>
      <g fill={`url(#${id})`} stroke={`url(#${id})`} strokeLinejoin="round"><path className="star" d={BIG_STAR} strokeWidth="1.6" /><path className="star small" d={SMALL_STAR} strokeWidth="1.2" /></g>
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
      {state === 'working' && <i className="run"><i style={progress === undefined ? undefined : { transform: `scaleX(${progress})` }} className={progress === undefined ? 'loop' : ''} /></i>}
    </div>
  )
}

export const Top = ({ title, onBack, sub, agent }: { title: string; onBack?: () => void; sub?: string; agent?: [state: AgentState, text: string, progress?: number] }) => (<>
  <header className="top">{onBack && <button className="icon-btn" aria-label="Back" onClick={onBack}><ArrowLeft size={22} /></button>}<div className="grow"><h1>{title}</h1>{sub && <p>{sub}</p>}</div></header>
  {agent && <AgentStrip state={agent[0]} text={agent[1]} progress={agent[2]} publish />}
</>)

export const AiPick = () => <span className="suggested">Clara's pick</span>

/** `looks` are the things it goes through on the way, shown one at a time. */
export type Step = [doing: string, found: string, looks?: string[]]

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

/**
 * Clara's work, slow enough to follow. The time is remembered, so coming back to a screen
 * shows the result and "Thought for 8 seconds" instead of making anyone wait again.
 */
export function useThinking(key: string, count: number, ms: number, fail?: { at: number; now: boolean; onFail: () => void }) {
  const [seen] = useState(getTrip().thought[key] !== undefined)
  const [step, setStep] = useState(seen ? count : 0)
  const [failed, setFailed] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const began = useRef(0)
  const ready = step >= count
  useEffect(() => {
    if (ready || failed) return
    began.current ||= Date.now()
    const tick = window.setInterval(() => setSeconds(Math.floor((Date.now() - began.current) / 1000)), 250)
    return () => clearInterval(tick)
  }, [ready, failed])
  useEffect(() => {
    if (ready || failed) return
    const id = window.setTimeout(() => { if (fail?.now && step === fail.at) { setFailed(true); fail.onFail() } else setStep(step + 1) }, ms)
    return () => clearTimeout(id)
  }, [step, ready, failed, ms, fail])
  useEffect(() => {
    if (ready && !seen) setTrip((t) => (t.thought[key] !== undefined ? t : { ...t, thought: { ...t.thought, [key]: Math.max(1, Math.round((Date.now() - began.current) / 1000)) } }))
  }, [ready, seen, key])
  return { step, ready, failed, seconds, skip: () => setStep(count), retry: () => setFailed(false) }
}

/** What Clara is doing right now, line by line, with a running clock. */
export function Thinking({ steps, step, seconds, failed, onSkip }: { steps: Step[]; step: number; seconds: number; failed?: boolean; onSkip?: () => void }) {
  // Friends who have the link see the same line on their phones.
  const now = failed ? 'Trying again soon' : steps[Math.min(step, steps.length - 1)][0]
  useEffect(() => setTrip((t) => ({ ...t, work: { state: failed ? 'needs' : 'working', text: now } })), [now, failed])
  return (
    <section className="think" aria-label="What Clara is doing">
      <header><AgentMark size={34} state={failed ? 'needs' : 'working'} /><div className="grow"><b className={failed ? '' : 'sheen'}>{failed ? 'Stopped' : 'Thinking'}</b><small>{seconds} {seconds === 1 ? 'second' : 'seconds'}</small></div>{!failed && onSkip && <button className="link" onClick={onSkip}>Skip</button>}</header>
      <ol className="trail">{steps.slice(0, step + 1).map(([doing, found, looks], i) => (
        <li key={doing} className={i < step ? 'done' : failed ? 'failed' : 'now'} aria-current={i === step ? 'step' : undefined}>
          <span className="stop">{i < step ? <Check size={12} strokeWidth={3.5} /> : failed ? <CircleAlert size={20} /> : null}</span>
          <div className="grow"><p>{i < step ? <><small>{doing}</small>{found}</> : doing}</p>
            {i === step && !failed && looks && <span className="looks">{looks.map((x, n) => <i key={x} style={{ animationDelay: `${n * 0.28}s` }}>{x}</i>)}</span>}</div></li>))}</ol>
    </section>
  )
}

/** The agent's work as stops on a route: done, current, still to come. */
export const Trail = ({ steps, step, failed }: { steps: Step[]; step: number; failed?: boolean }) => (
  <ol className="trail">{steps.map(([doing, found], i) => (
    <li key={doing} className={i < step ? 'done' : i === step ? (failed ? 'failed' : 'now') : 'next'} aria-current={i === step ? 'step' : undefined}>
      <span className="stop">{i < step ? <Check size={12} strokeWidth={3.5} /> : i === step && failed ? <CircleAlert size={20} /> : null}</span><p>{i < step ? <><small>{doing}</small>{found}</> : doing}</p></li>))}</ol>
)

/** The same trail, folded away once the work is finished. */
export const Worked = ({ steps, title = 'How I worked this out', seconds, unsure }: { steps: Step[]; title?: string; seconds?: number; unsure?: string }) => (
  <details className="worked"><summary><AgentMark size={22} /><span className="grow">{seconds ? `Thought for ${seconds} ${seconds === 1 ? 'second' : 'seconds'}` : title}</span><ChevronDown size={18} /></summary>
    <Trail steps={steps} step={steps.length} />{unsure && <p className="unsure"><CircleAlert size={16} /> {unsure}</p>}</details>
)

/** The person's own words, with the parts the agent picked up in bold. */
export const ReadText = ({ text }: { text: string }) => {
  return <>{phrases(text).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text))}</>
}

export function planSteps(t: Trip): Step[] {
  const d = DATES[t.date ?? 'feb'], gap = gapOf(t), n = active(t).length
  return [
    ['Dates', `${d.label}. ${d.moon}`],
    ...(t.wishes.length ? [['Wishes', `${t.wishes.filter((w) => wishMet(t, w)).length} of ${t.wishes.length} are in the plan`] as Step] : []),
    ['Getting there', `${TRAINS[t.train].trip}, ${rupees(TRAINS[t.train].fare)} each both ways`],
    ['Driving', `About ${driveHours(t)} hours across three days, for ${t.places.length} stops`],
    ['Stay', `${STAYS[t.stay].name}: ${t.rechecking ? 'asking about the rooms' : stayStatus(t, t.stay).text.toLowerCase()}`],
    ['Cost', `${rupees(costs(t).total)} split between ${n}, with ${rupees(t.buffer)} each set aside`],
    ['Budget', gap ? `${rupees(gap)} over` : t.budget ? `Within ${rupees(t.budget)} each` : 'None set'],
  ]
}
