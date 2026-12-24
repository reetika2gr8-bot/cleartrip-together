import { useState, type ReactNode } from 'react'
import { CalendarDays, Check, MapPin, Wallet, X } from 'lucide-react'
import { DATES, DESTS, PEAK_STORY, WISHES } from './engine/data'
import { andList, costs, destFit, findOptions, gapOf, planFor, rupees } from './engine/engine'
import { STEP } from './engine/intent'
import type { DestId, Trip } from './engine/types'
import { Thinking, Top, Worked, useThinking, type Step } from './agent'
import { log, setTrip, useTrip } from './store'
import { Sheet, StoryLine, Thumb } from './ui'

type Way = 'raise' | 'elsewhere' | 'move'

/** Nothing in Aizawl fits the budget. Clara says why, shows the numbers, and leaves the choice open. */
export function OverBudget() {
  const t = useTrip()
  const [way, setWay] = useState<Way | null>(null)
  const [places, setPlaces] = useState(false)
  const budget = t.budget ?? 0, dates = DATES[t.date ?? 'ny'], peak = t.date === 'ny'
  const each = costs(t).each, need = Math.ceil(each / STEP) * STEP
  const { closest, tried } = findOptions(t)
  const usual = planFor({ ...t, date: 'feb' }), n = t.members.length
  const line = (x: Trip, key: string) => costs(x).lines.find((l) => l.key === key)!.total / n
  const rises = ([['stay', 'Stay, 2 nights'], ['car', 'Car and driver'], ['entry', 'Permit and entry']] as const).map(([k, label]) => ({ label, before: line(usual, k), after: line(t, k) }))
  const top = Math.max(...rises.map((r) => r.after))
  const similar = (['nongjrong', 'haflong'] as DestId[]).map((id) => ({ id, ...destFit(t, id) })).filter((x) => !x.over)
  const canMove = peak && !gapOf(usual)

  const steps: Step[] = [
    [`Checking ${dates.label} in Aizawl`, peak ? 'New Year weekend, so it is peak season' : 'A usual weekend', peak ? ['Peak season', 'Crowded', 'Hotels fill early'] : [dates.short]],
    ['Pricing your trip', `${rupees(each)} each, which is ${rupees(each - budget)} over`, ['Train', 'Stay', 'Car', 'Food', 'Entry']],
    [`Trying ${tried} cheaper versions`, `The lowest is ${rupees(closest.after)} each, still over`, ['Sleeper class', 'Fewer stops', 'Other hotels', 'Smaller buffer']],
    ['Looking for another way', [similar.length && `${similar.length} places like Aizawl`, canMove && 'one cheaper weekend'].filter(Boolean).join(' and ') || 'Only a higher budget works', [...similar.map((x) => DESTS[x.id].name), ...(canMove ? [DATES.feb.short] : [])]],
  ]
  const { step, ready, seconds, skip } = useThinking('budget', steps.length, 1800)

  const go = () => {
    if (way === 'elsewhere') return setPlaces(true)
    setTrip((x) => way === 'raise' ? log({ ...x, budget: need, stage: 'places' }, 'Aarav', `raised the budget to ${rupees(need)} each`)
      : log({ ...x, date: 'feb', stage: 'places' }, 'Aarav', `moved the trip to ${DATES.feb.label}`))
  }
  const card = (id: Way, Icon: typeof Wallet, keep: string, change: ReactNode) => (
    <button type="button" role="radio" aria-checked={way === id} className={'option way ' + (way === id ? 'picked' : '')} onClick={() => setWay(id)}>
      <span className="row-icon"><Icon size={21} /></span><div className="grow"><b>{keep}</b><p>{change}</p></div>{way === id && <Check size={20} />}</button>)

  return (
    <div className="screen">
      <Top title={ready ? 'Your budget' : 'Planning Aizawl'} onBack={() => setTrip((x) => ({ ...x, stage: 'chat' }))} agent={ready ? ['needs', 'Nothing fits yet. I need your call'] : undefined} />
      {!ready ? <div className="scroll"><Thinking steps={steps} step={step} seconds={seconds} onSkip={skip} /><div className="skeletons" aria-hidden="true"><i /></div></div> : <div className="scroll">
        <p className="big-line">I couldn't find an Aizawl trip within <b>{rupees(budget)} each</b>.</p>
        {peak && <p className="why"><span>Why</span>New Year is peak season. Aizawl is crowded, so stays, cars and activities cost more.</p>}
        {peak && <section className="rise" aria-label="What costs more at New Year, each">
          <header><h2>What went up</h2><small><i /> Usual <i className="now" /> New Year</small></header>
          {rises.map((r) => <div key={r.label}><span>{r.label}</span><b>{rupees(r.before)} <em>to {rupees(r.after)}</em></b><i style={{ width: `${(r.after / top) * 100}%` }}><i style={{ width: `${(r.before / r.after) * 100}%` }} /></i></div>)}</section>}
        <div className="closest"><div><small>Your budget</small><b>{rupees(budget)}</b></div><div><small>Cheapest trip</small><b>{rupees(closest.after)}</b></div><div><small>Full trip</small><b>{rupees(each)}</b></div></div>
        <h2>What would you like to do?</h2>
        <div className="stack" role="radiogroup" aria-label="Ways to go on">
          {card('raise', Wallet, 'Keep Aizawl and your dates', <>Raise the budget to <b>{rupees(need)}</b>. The trip is about {rupees(each)} each.</>)}
          {similar.length > 0 && card('elsewhere', MapPin, 'Keep your budget and dates', <>Go somewhere like Aizawl, from <b>{rupees(Math.min(...similar.map((x) => x.each)))}</b> each.</>)}
          {canMove && card('move', CalendarDays, 'Keep Aizawl and your budget', <>Go on <b>{DATES.feb.label}</b>, for about {rupees(costs(usual).each)} each.</>)}
        </div>
        <Worked steps={steps} seconds={t.thought.budget} unsure="I couldn't check live prices." />
        {peak && <section><h2>How busy it gets</h2><StoryLine s={PEAK_STORY} /><p className="hint">The crowds are reported. The prices here are samples.</p></section>}
      </div>}
      {ready && <div className="dock"><button className="btn" disabled={!way} onClick={go}>{way === 'raise' ? `Raise it to ${rupees(need)}` : way === 'elsewhere' ? 'See similar places' : way === 'move' ? `Move to ${DATES.feb.label}` : 'Choose one to go on'}</button><p className="hint center">I'll never go over your budget without asking.</p></div>}
      {places && <Sheet title="Places like Aizawl" onClose={() => setPlaces(false)} footer={<button className="btn" onClick={() => setPlaces(false)}>Back to my options</button>}>
        <div className="stack">{similar.map((x) => { const d = DESTS[x.id], met = x.rows.filter((r) => r.met).map((r) => WISHES[r.wish].short), not = x.rows.filter((r) => !r.met).map((r) => WISHES[r.wish].short); return (
          <article key={x.id} className="option still like"><div className="row"><Thumb name={x.id} /><div className="grow"><b>{d.name}, {d.state}</b><p>{d.line}</p></div></div>
            <ul className="whys"><li className="pro"><Check size={16} /><span>About {rupees(x.each)} each, within budget</span></li>{met.length > 0 && <li className="pro"><Check size={16} /><span>Has {andList(met)}</span></li>}{not.length > 0 && <li className="con"><X size={16} /><span>No {andList(not)}</span></li>}<li className="con"><X size={16} /><span>{d.journey}, in daylight</span></li></ul></article>) })}</div>
        <p className="hint">Costs are sample New Year estimates. This demo only has a full plan for Aizawl, so go back to carry on.</p>
      </Sheet>}
    </div>
  )
}
