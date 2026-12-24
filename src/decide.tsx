import { useEffect, useState, type ReactNode } from 'react'
import { Check, ChevronRight, CircleAlert, CircleHelp, Plane, TrainFront, X } from 'lucide-react'
import { DATES, DESTS, FLIGHT_SOURCE, STAYS, TRAINS, WISHES } from './engine/data'
import { active, andList, costs, destFit, fitRooms, gapOf, planFor, rupees, stayAnswers, stayStatus, swapStay, type Reply } from './engine/engine'
import type { DestId, StayId, TrainId, Trip } from './engine/types'
import { AiPick, Top, Trail, Worked, useSteps, type Step } from './agent'
import { agentLog, later, log, setTrip, useTrip } from './store'
import { Delta, Photo, StoryLine, Thumb } from './ui'

const go = (stage: Trip['stage']) => setTrip((t) => ({ ...t, stage }))
const has = (names: string[]) => (names.length === 1 ? 'has' : 'have')

// ---------- Where to go ----------

export function Where() {
  const t = useTrip()
  const ids = Object.keys(DESTS) as DestId[]
  const fit = Object.fromEntries(ids.map((d) => [d, destFit(t, d)])) as Record<DestId, ReturnType<typeof destFit>>
  const best = [...ids].sort((a, b) => fit[b].score - fit[a].score)[0]
  const been = ids.filter((d) => fit[d].been.length)
  const steps: Step[] = [
    ['Reading what everyone asked for', fit.aizawl.of ? `${fit.aizawl.of} people told me what they'd like` : 'Nobody has asked for anything specific yet'],
    ['Checking who has been where', been.length ? been.map((d) => `${andList(fit[d].been)} ${has(fit[d].been)} been to ${DESTS[d].name}`).join('. ') : 'All three are new to everyone who replied'],
    ['Comparing the journeys', 'One night asleep on a train, or hours on the road in daylight'],
    ['Estimating the cost', ids.map((d) => `${DESTS[d].name} ${rupees(fit[d].each)}`).join(', ')],
  ]
  const seen = t.destination !== null
  const step = useSteps(steps.length, 650, seen)
  const ready = step >= steps.length
  const [id, setId] = useState<DestId>(t.destination ?? best)
  const d = DESTS[id], f = fit[id]
  const cheaper = ids.filter((x) => fit[x].each < fit[best].each).sort((x, y) => fit[x].each - fit[y].each)[0]
  const missing = fit[best].rows.filter((r) => !r.met)
  const why = [
    cheaper && `It costs about ${rupees(fit[best].each - fit[cheaper].each)} more than ${DESTS[cheaper].name}.`,
    fit[best].been.length ? '' : cheaper && fit[cheaper].been.length ? 'But nobody has been there.' : '',
    fit[best].rows.length ? (missing.length ? `It has most of what your friends asked for, but not ${andList(missing.map((r) => WISHES[r.wish].short))}.` : 'It has everything your friends asked for.') : '',
    'You also sleep through the journey.',
  ].filter(Boolean).join(' ')
  const choose = () => setTrip((x) => log({ ...x, destination: id, stage: 'travel' }, 'Aarav', `chose ${d.name}`))
  return (
    <div className="screen">
      <Top title="Where should you go?" onBack={() => go('chat')} agent={ready ? ['needs', `I'd go with ${DESTS[best].name}`] : ['working', steps[step][0], step / steps.length]} />
      {!ready ? <div className="scroll"><Trail steps={steps} step={step} /><div className="skeletons" aria-hidden="true"><i /></div></div> : <div className="scroll where">
        <div className="hero" key={id}><Photo name={id}>{id === best && <AiPick />}<h2>{d.name}</h2><p>{d.line}</p></Photo></div>
        <div className="dest-tabs" role="radiogroup" aria-label="Places to compare">{ids.map((x) => (
          <button key={x} role="radio" aria-checked={x === id} className={x === id ? 'on' : ''} onClick={() => setId(x)}><Thumb name={x} /><b>{DESTS[x].name}</b><small>About {rupees(fit[x].each)}</small>{t.wants.where.includes(x) && <small className="yours">Your idea</small>}</button>))}</div>
        <p className={'been ' + (f.been.length ? 'bad' : 'good')}>{f.been.length ? <><CircleAlert size={18} /> {andList(f.been)} {has(f.been)} already been here</> : <><Check size={18} /> New for everyone who has replied</>}</p>
        {id === best && <p className="why"><span>Why {d.name}</span>{why}</p>}
        <dl className="facts">
          <div><dt>Getting there</dt><dd><b>{d.journey}</b>{d.journeyNote}</dd></div>
          <div><dt>Each person</dt><dd><b>About {rupees(f.each)}</b>{f.over ? `${rupees(f.over)} over one traveller's limit` : 'Inside every limit so far'}</dd></div>
          <div><dt>When to go</dt><dd><b>{d.season}</b></dd></div>
        </dl>
        {f.rows.length > 0 && <section><h2>What your friends asked for</h2><ul className="wish-list">{f.rows.map((r) => <li key={r.wish} className={r.met ? 'met' : ''}>{r.met ? <Check size={17} /> : <X size={17} />}<b>{WISHES[r.wish].label}</b><span>{andList(r.who)}</span></li>)}</ul></section>}
        <section><h2>From people who went</h2>{d.stories.map((s) => <StoryLine key={s.url + s.who} s={s} />)}<p className="hint">I summarised these. Open them to read the full story.</p></section>
        <Worked steps={steps} title="How I compared them" unsure="Costs are sample estimates. I couldn't check the weather." />
      </div>}
      {ready && <div className="dock">{id === 'aizawl' ? <button className="btn" onClick={choose}>Go with Aizawl</button>
        : <><button className="btn" disabled>Go with {d.name}</button><p className="hint center">This demo only has a full plan for Aizawl.</p></>}</div>}
    </div>
  )
}

// ---------- Flight or train ----------

// Hours from Thursday noon to Monday noon.
const SPAN = 96
const JOURNEY: Record<'train' | 'flight', { out: [number, number]; back: [number, number] }> = {
  train: { out: [7, 20.5], back: [79, 92.5] },
  flight: { out: [24.3, 25.5], back: [74.2, 75.4] },
}
const thereFor = (k: 'train' | 'flight') => Math.round(JOURNEY[k].back[0] - JOURNEY[k].out[1])
const pct = (h: number) => `${(h / SPAN) * 100}%`

function TimeBar({ k }: { k: 'train' | 'flight' }) {
  const j = JOURNEY[k]
  return <div className={'time-bar ' + k} role="img" aria-label={`${thereFor(k)} hours in Aizawl`}>
    <i className="move" style={{ left: pct(j.out[0]), width: pct(j.out[1] - j.out[0]) }} />
    <b style={{ left: pct(j.out[1]), width: pct(j.back[0] - j.out[1]) }}>{thereFor(k)} hours there</b>
    <i className="move" style={{ left: pct(j.back[0]), width: pct(j.back[1] - j.back[0]) }} />
  </div>
}

export function Travel() {
  const t = useTrip()
  const days = DATES[t.date ?? 'feb'].days
  const whole = (train: TrainId) => planFor({ ...t, train }, 'Scenic Escape')
  const fly = whole('flight'), rail = whole('ac3')
  const extra = TRAINS.flight.fare - TRAINS.ac3.fare
  const steps: Step[] = [
    ['Looking up flights', `One direct flight a day, from ${rupees(TRAINS.flight.fare / 2)} one way`],
    ['Looking up trains', `Overnight both ways, ${rupees(TRAINS.ac3.fare)} return in AC 3 Tier`],
    ['Adding each to the whole trip', `${rupees(costs(fly).each)} each by air, ${rupees(costs(rail).each)} by train`],
    ['Counting hours in Aizawl', `${thereFor('flight')} hours by air, ${thereFor('train')} by train`],
  ]
  const [seen] = useState(t.travelSeen === true)
  const step = useSteps(steps.length, 600, seen)
  const ready = step >= steps.length
  const [pick, setPick] = useState<TrainId>(t.train)
  const over = gapOf(fly), chosen = whole(pick)
  const choose = () => setTrip((x) => log({ ...x, train: pick, travelSeen: true, stage: 'places' }, 'Aarav', pick === 'flight' ? 'chose to fly' : `chose the night train, ${TRAINS[pick].name}`))
  return (
    <div className="screen">
      <Top title="Fly or take the train?" onBack={() => go('where')} agent={ready ? ['needs', `I'd take the night train`] : ['working', steps[step][0], step / steps.length]} />
      {!ready ? <div className="scroll"><Trail steps={steps} step={step} /></div> : <div className="scroll">
        <p className="big-line">The train costs <b>{rupees(extra)} less</b> each, and gives you <b>{thereFor('train') - thereFor('flight')} more hours</b> in Aizawl.</p>
        <figure className="times"><div className="time-days" aria-hidden="true">{days.map((d, i) => <span key={d} style={{ left: pct(Math.max(0, i * 24 - 12)) }}>{d.slice(0, 3)}</span>)}</div>
          <p><TrainFront size={17} /> Night train</p><TimeBar k="train" /><p><Plane size={17} /> Flight</p><TimeBar k="flight" />
          <figcaption><i /> Travelling. By train that's while you sleep.</figcaption></figure>
        <div className="stack" role="radiogroup" aria-label="How to get there">{(['ac3', 'sleeper', 'flight'] as TrainId[]).map((k) => { const g = gapOf(whole(k)); return (
          <button key={k} role="radio" aria-checked={pick === k} className={'option ' + (pick === k ? 'picked' : '')} onClick={() => setPick(k)}><div className="grow">{k === 'ac3' && <AiPick />}<b>{TRAINS[k].trip === 'Flight' ? 'Direct flight' : `Night train, ${TRAINS[k].name}`}</b><p>{TRAINS[k].note}</p>{g > 0 && <p className="err">Whole trip goes {rupees(g)} over a limit</p>}</div><div className="right"><b className="fare">{rupees(TRAINS[k].fare)}</b></div></button>) })}</div>
        <p className="hint">Return prices for one person. The flight price is a starting fare from <a href={FLIGHT_SOURCE} target="_blank" rel="noreferrer">Cleartrip's route page</a>. Train fares and the flight home time are samples.</p>
        {pick === 'flight' && over > 0 && <p className="note bad"><CircleAlert size={17} /> You can still fly. The whole trip would come to about {rupees(costs(chosen).each)} each.</p>}
        <Worked steps={steps} title="How I compared them" />
      </div>}
      {ready && <div className="dock"><button className="btn" onClick={choose}>{pick === 'flight' ? 'Choose the flight' : 'Choose the night train'}</button></div>}
    </div>
  )
}

// ---------- Checking the stay ----------

const ICON: Record<Reply, ReactNode> = { yes: <Check size={15} strokeWidth={3} />, part: <CircleAlert size={18} />, none: <CircleHelp size={18} /> }

/** The questions the agent put to a property, with each answer as it came back. */
export const StayAnswers = ({ t, id, upTo = 99 }: { t: Trip; id: StayId; upTo?: number }) => (
  <ul className="answers">{stayAnswers(t, id).map((x, i) => (
    <li key={x.q} className={i < upTo ? x.reply : 'wait'}><span className="ans-icon">{i < upTo ? ICON[x.reply] : null}</span><div><p>{x.q}</p>{i < upTo ? <b>{x.a}</b> : i === upTo ? <b className="muted">Asking…</b> : null}</div></li>))}</ul>
)

export function StayStep() {
  const t = useTrip()
  const [id, setId] = useState<StayId>(t.stay)
  const [seen] = useState(t.stayOk.includes(t.stay))
  const asked = stayAnswers(t, id)
  const step = useSteps(asked.length, 620, seen)
  const ready = step >= asked.length
  const s = STAYS[id], status = stayStatus(t, id)
  const sure = asked.filter((x) => x.reply === 'yes').length
  useEffect(() => { if (ready && !seen) agentLog(`asked ${STAYS.hillcrest.name} ${asked.length} questions`) }, [ready, seen, asked.length])
  const use = () => setTrip((x) => {
    const n = active(x).length
    const next = { ...x, stay: id, rooms: id === x.stay ? x.rooms : fitRooms(id, n) ?? x.rooms, stage: 'plan' as const, stayOk: STAYS[id].check === 'confirmed' ? [...new Set([...x.stayOk, id])] : x.stayOk }
    if (STAYS[id].check === 'listed') later(2600, () => setTrip((y) => (y.stay === id && !y.stayOk.includes(id) ? log({ ...y, stayOk: [...y.stayOk, id] }, STAYS[id].name, 'confirmed the rooms') : y)))
    return log(next, 'Aarav', `picked ${STAYS[id].name}`)
  })
  return (
    <div className="screen">
      <Top title={ready ? 'I checked the stay' : 'Checking the stay'} onBack={() => go('compare')} agent={ready ? ['needs', `${sure} of ${asked.length} answers are a clear yes`] : ['working', `Asking ${s.name}`, step / asked.length]} />
      <div className="scroll where">
        <div className="hero low" key={id}><Photo name={id}>{ready && id === 'hillcrest' && <AiPick />}<h2>{s.name}</h2><p>{s.area} · {s.perks.join(' · ')}</p></Photo></div>
        <section><h2>{ready ? 'What I asked, and what they said' : 'What I am asking them'}</h2><StayAnswers t={t} id={id} upTo={ready ? 99 : step} /></section>
        {ready && <section><h2>Others I tried</h2><div className="stack">{(Object.keys(STAYS) as StayId[]).filter((x) => x !== id).map((x) => { const o = STAYS[x], p = swapStay({ ...t, stay: id, rooms: fitRooms(id, active(t).length) ?? t.rooms }, x), st = stayStatus(t, x); return (
          <button key={x} className="option" onClick={() => setId(x)}><Thumb name={x} /><div className="grow"><b>{o.name}</b><p>{o.bookable ? st.text : "No answer, and can't be booked here"}</p></div><div className="right"><Delta value={p.after - p.before} /><ChevronRight size={18} /></div></button>) })}</div></section>}
        <p className="hint">This conversation is simulated, and the property is made up. No hotel was contacted.</p>
      </div>
      {ready && <div className="dock">{status.check === 'listed' && <p className="hint center">I'll keep asking them while you look at the plan.</p>}{!s.bookable && <p className="hint center">Pick one of the other two to book here.</p>}<button className="btn" disabled={!s.bookable} onClick={use}>Use {s.name}</button></div>}
    </div>
  )
}

