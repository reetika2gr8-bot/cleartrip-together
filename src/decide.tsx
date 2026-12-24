import { useEffect, useState, type ReactNode } from 'react'
import { Check, ChevronRight, CircleAlert, CircleHelp, Moon, Plane, TrainFront, X } from 'lucide-react'
import { DATES, DESTS, FLIGHT_SOURCE, STAYS, TRAINS, WISHES } from './engine/data'
import { active, andList, costs, destFit, fitRooms, gapOf, planFor, rupees, stayAnswers, stayStatus, swapStay, type Reply } from './engine/engine'
import type { DestId, StayId, TrainId, Trip } from './engine/types'
import { AiPick, Top, Trail, Worked, useSteps, type Step } from './agent'
import { agentLog, later, log, setTrip, useTrip } from './store'
import { Delta, Photo, StoryLine, Thumb } from './ui'

const go = (stage: Trip['stage']) => setTrip((t) => ({ ...t, stage }))

// ---------- Where to go ----------

export function Where() {
  const t = useTrip()
  const ids = Object.keys(DESTS) as DestId[]
  const fit = Object.fromEntries(ids.map((d) => [d, destFit(t, d)])) as Record<DestId, ReturnType<typeof destFit>>
  const best = [...ids].sort((a, b) => fit[b].score - fit[a].score)[0]
  const steps: Step[] = [
    ['Reading what you want', t.wishes.length ? `You'd love ${andList(t.wishes.map((w) => WISHES[w].short))}` : 'Nothing specific, so I looked at journeys and cost'],
    ['Checking where you have been', t.been.length ? `Some of you have been to ${andList(t.been.map((d) => DESTS[d].name))}` : "You didn't mention any of these"],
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
    cheaper && fit[cheaper].been && !fit[best].been ? `But some of you have already been to ${DESTS[cheaper].name}.` : '',
    fit[best].rows.length ? (missing.length ? `It doesn't have ${andList(missing.map((r) => WISHES[r.wish].short))}.` : 'It has everything you asked for.') : '',
    best === 'aizawl' && 'You also sleep through the journey.',
  ].filter(Boolean).join(' ')
  const choose = () => setTrip((x) => log({ ...x, destination: id, stage: 'travel' }, 'Aarav', `chose ${d.name}`))
  return (
    <div className="screen">
      <Top title="Where should you go?" onBack={() => go('chat')} agent={ready ? ['needs', `I'd go with ${DESTS[best].name}`] : ['working', steps[step][0], step / steps.length]} />
      {!ready ? <div className="scroll"><Trail steps={steps} step={step} /><div className="skeletons" aria-hidden="true"><i /></div></div> : <div className="scroll where">
        <div className="hero" key={id}><Photo name={id}>{id === best && <AiPick />}<h2>{d.name}</h2><p>{d.line}</p></Photo></div>
        <div className="dest-tabs" role="radiogroup" aria-label="Places to compare">{ids.map((x) => (
          <button key={x} role="radio" aria-checked={x === id} className={x === id ? 'on' : ''} onClick={() => setId(x)}><Thumb name={x} /><b>{DESTS[x].name}</b><small>About {rupees(fit[x].each)}</small>{t.wants.where.includes(x) && <small className="yours">Your idea</small>}</button>))}</div>
        {t.been.length > 0 && <p className={'been ' + (f.been ? 'bad' : 'good')}>{f.been ? <><CircleAlert size={18} /> Some of you have already been here</> : <><Check size={18} /> New for all of you</>}</p>}
        {id === best && <p className="why"><span>Why {d.name}</span>{why}</p>}
        <dl className="facts">
          <div><dt>Getting there</dt><dd><b>{d.journey}</b>{d.journeyNote}</dd></div>
          <div><dt>Each person</dt><dd><b>About {rupees(f.each)}</b>{f.over ? `${rupees(f.over)} over budget` : t.budget ? 'Within budget' : 'Travel, stay, car and food'}</dd></div>
          <div><dt>When to go</dt><dd><b>{d.season}</b></dd></div>
        </dl>
        {f.rows.length > 0 && <section><h2>What you asked for</h2><ul className="wish-list">{f.rows.map((r) => <li key={r.wish} className={r.met ? 'met' : ''}>{r.met ? <Check size={17} /> : <X size={17} />}<b>{WISHES[r.wish].label}</b><span>{r.met ? 'Yes' : 'Not here'}</span></li>)}</ul></section>}
        <section><h2>From people who went</h2>{d.stories.map((s) => <StoryLine key={s.url + s.who} s={s} />)}<p className="hint">I summarised these. Open them to read the full story.</p></section>
        <Worked steps={steps} title="How I compared them" unsure="Costs are sample estimates. I couldn't check the weather." />
      </div>}
      {ready && <div className="dock">{id === 'aizawl' ? <button className="btn" onClick={choose}>Go with Aizawl</button>
        : <><button className="btn" disabled>Go with {d.name}</button><p className="hint center">This demo only has a full plan for Aizawl.</p></>}</div>}
    </div>
  )
}

// ---------- Flight or train ----------

// Days count from the evening before the trip: 0 is Thursday for the February dates.
type Leg = [day: number, time: string]
const LEGS: Record<'train' | 'flight', { leave: Leg; arrive: Leg; home: Leg }> = {
  train: { leave: [0, '7:00 pm'], arrive: [1, '8:30 am'], home: [4, '8:30 am'] },
  flight: { leave: [1, '12:20 pm'], arrive: [1, '1:30 pm'], home: [3, '3:20 pm'] },
}

/** A journey the way a ticket shows it: when you leave, when you arrive, and what happens in between. */
function Ticket({ k, days }: { k: 'train' | 'flight'; days: string[] }) {
  const { leave, arrive, home } = LEGS[k], day = (d: number) => days[d].slice(0, 3)
  return <>
    <span className="ticket"><span><small>{day(leave[0])}</small><b>{leave[1]}</b><small>Guwahati</small></span>
      <span className="ride"><i />{k === 'train' ? <><Moon size={14} fill="currentColor" /> Overnight</> : '1 hr 10 min'}<i /></span>
      <span><small>{day(arrive[0])}</small><b>{arrive[1]}</b><small>Aizawl</small></span></span>
    <span className="ticket-back">Back home {day(home[0])}, {home[1]}</span>
  </>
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
    ['Checking when you arrive', `${LEGS.train.arrive[1]} by train, ${LEGS.flight.arrive[1]} by air`],
  ]
  const [seen] = useState(t.travelSeen === true)
  const step = useSteps(steps.length, 600, seen)
  const ready = step >= steps.length
  const [pick, setPick] = useState<TrainId>(t.train)
  const morning = `${{ Fri: 'Friday', Sat: 'Saturday' }[days[1].slice(0, 3)]} morning`
  const over = gapOf(fly), chosen = whole(pick)
  const choose = () => setTrip((x) => log({ ...x, train: pick, travelSeen: true, stage: 'places' }, 'Aarav', pick === 'flight' ? 'chose to fly' : `chose the night train, ${TRAINS[pick].name}`))
  return (
    <div className="screen">
      <Top title="Fly or take the train?" onBack={() => go(t.wants.where.length === 1 && t.wants.where[0] === t.destination ? 'chat' : 'where')} agent={ready ? ['needs', `I'd take the night train`] : ['working', steps[step][0], step / steps.length]} />
      {!ready ? <div className="scroll"><Trail steps={steps} step={step} /></div> : <div className="scroll">
        <p className="big-line">The night train saves <b>{rupees(extra)} each</b>, and you're there <b>by morning</b>.</p>
        <div className="stack" role="radiogroup" aria-label="How to get there">{(['ac3', 'flight', 'sleeper'] as TrainId[]).map((k) => { const g = gapOf(whole(k)), air = k === 'flight'; return (
          <button key={k} role="radio" aria-checked={pick === k} className={'option trip ' + (pick === k ? 'picked' : '')} onClick={() => setPick(k)}>
            {k === 'ac3' && <AiPick />}
            <span className="trip-top">{air ? <Plane size={20} /> : <TrainFront size={20} />}<b className="grow">{air ? 'Flight' : k === 'ac3' ? `Night train, ${TRAINS.ac3.name}` : `Same train, ${TRAINS.sleeper.name}`}</b><b className="fare">{rupees(TRAINS[k].fare)}</b></span>
            {k !== 'sleeper' && <Ticket k={air ? 'flight' : 'train'} days={days} />}
            {k === 'ac3' ? <span className="ok-text"><Check size={16} /> You get {morning} in Aizawl</span> : air ? <><span className="err"><X size={16} /> You miss {morning}</span>{g > 0 && <span className="err"><X size={16} /> Whole trip goes {rupees(g)} over budget</span>}</> : <span className="muted">{TRAINS[k].note}</span>}
          </button>) })}</div>
        <p className="hint">Prices are per person, both ways. The flight price is a starting fare from <a href={FLIGHT_SOURCE} target="_blank" rel="noreferrer">Cleartrip's route page</a>. Train fares and the flight home time are samples.</p>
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

