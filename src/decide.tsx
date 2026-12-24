import { useEffect, useState, type ReactNode } from 'react'
import { Check, CircleAlert, CircleHelp, Moon, Plane, Plus, Search, TrainFront, Users, X } from 'lucide-react'
import { DATES, DESTS, FLIGHT_SOURCE, STAYS, TRAINS, WISHES } from './engine/data'
import { active, andList, costs, destFit, fitRooms, gapOf, isAir, nightFor, outOfReach, planFor, roomText, rupees, stayAnswers, stayStatus, suggest, type Reply } from './engine/engine'
import type { DateId, DestId, StayId, TrainId, Trip } from './engine/types'
import { AiPick, Thinking, Top, Worked, useThinking, type Step } from './agent'
import { agentLog, askFriends, later, log, setTrip, useTrip } from './store'
import { rideLine, stayLine, wantedRide, wantedStay } from './ready'
import { Photo, Sheet, StoryLine, Thumb } from './ui'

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
  const { step, ready, seconds, skip } = useThinking('where', steps.length, 1500)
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
  const choose = () => setTrip((x) => { const y = x.thought.places === undefined ? planFor({ ...x, ...suggest(x) }) : x; return log({ ...y, destination: id, stage: outOfReach(y) ? 'budget' : 'places' }, 'Aarav', `chose ${d.name}`) })
  return (
    <div className="screen">
      <Top title="Where should you go?" onBack={() => go('chat')} agent={ready ? ['needs', `I'd go with ${DESTS[best].name}`] : undefined} />
      {!ready ? <div className="scroll"><Thinking steps={steps} step={step} seconds={seconds} onSkip={skip} /><div className="skeletons" aria-hidden="true"><i /></div></div> : <div className="scroll where">
        <div className="hero" key={id}><Photo name={id}>{id === best && <AiPick />}<h2>{d.name}</h2><p>{d.line}</p></Photo></div>
        <div className="dest-tabs" role="radiogroup" aria-label="Places to compare">{ids.map((x) => (
          <button key={x} role="radio" aria-checked={x === id} className={x === id ? 'on' : ''} onClick={() => setId(x)}><Thumb name={x} /><b>{DESTS[x].name}</b><small>About {rupees(fit[x].each)}</small>{t.wants.where.includes(x) && <small className="yours">Your idea</small>}</button>))}</div>
        {t.been.length > 0 && <p className={'been ' + (f.been ? 'bad' : 'good')}>{f.been ? <><CircleAlert size={18} /> Some of you have already been here</> : <><Check size={18} /> New for all of you</>}</p>}
        {id === best && <p className="why"><span>Why {d.name}</span>{why}</p>}
        <dl className="facts">
          <div><dt>Getting there</dt><dd><b>{d.journey}</b>{d.journeyNote}</dd></div>
          <div><dt>Each person</dt><dd><b>About {rupees(f.each)}</b>{f.over ? `${rupees(f.over)} over budget` : t.budget ? <span className="good">Within budget</span> : 'Travel, stay, car and food'}</dd></div>
          <div><dt>When to go</dt><dd><b>{d.season}</b></dd></div>
        </dl>
        {f.rows.length > 0 && <section><h2>What you asked for</h2><ul className="wish-list">{f.rows.map((r) => <li key={r.wish} className={r.met ? 'met' : ''}>{r.met ? <Check size={17} /> : <X size={17} />}<b>{WISHES[r.wish].label}</b><span>{r.met ? 'Yes' : 'Not here'}</span></li>)}</ul></section>}
        <section><h2>From people who went</h2>{d.stories.map((s) => <StoryLine key={s.url + s.who} s={s} />)}<p className="hint">I summarised these. Open them to read the full story.</p></section>
        <Worked steps={steps} seconds={t.thought.where} unsure="Costs are sample estimates. I couldn't check the weather." />
      </div>}
      {ready && <div className="dock">{id === 'aizawl' ? <button className="btn" onClick={choose}>Go with Aizawl</button>
        : <><button className="btn" disabled>Go with {d.name}</button><p className="hint center">This demo only has a full plan for Aizawl.</p></>}</div>}
    </div>
  )
}

// ---------- Comparing options ----------

/** One reason for or against, always about this trip. `key` marks money saved or a promise kept, which is written in green. */
type Why = [good: boolean, text: string, key?: boolean]
const whyClass = ([good, , key]: Why) => (good ? 'pro' : 'con') + (key ? ' key' : '')

/** The same card for journeys and hotels: choose it, read why, or take it out of the comparison. */
function Choice({ on, best, top, reasons, children, onPick, onRemove, name }: { on: boolean; best: boolean; top: ReactNode; reasons: Why[]; children?: ReactNode; onPick: () => void; onRemove?: () => void; name: string }) {
  return (
    <article className={'choice ' + (on ? 'picked' : '')}>
      <button type="button" role="radio" aria-checked={on} aria-label={name} className="choice-main" onClick={onPick}>
        <span className="choice-tags">{best && <AiPick />}</span>{top}{children}
        <ul className="whys">{reasons.map((r) => { const [good, text] = r; return <li key={text} className={whyClass(r)}>{good ? <Check size={16} /> : <X size={16} />}<span>{text}</span></li> })}</ul>
      </button>
      <footer><span className={on ? 'chosen' : ''}>{on ? <><Check size={15} /> Chosen</> : 'Tap to choose'}</span>{onRemove && <button className="link" aria-label={`Remove ${name}`} onClick={onRemove}><X size={14} /> Remove</button>}</footer>
    </article>
  )
}

const TripTotal = ({ t, rooms }: { t: Trip; rooms?: boolean }) => <p className="hint center">{rooms && `${roomText(t.rooms)}. `}{rupees(costs(t).each)} each for the whole trip{t.budget ? gapOf(t) ? <span className="bad-text">, {rupees(gapOf(t))} over budget</span> : <span className="good">, within budget</span> : null}</p>

const Explore = ({ label, onClick }: { label: string; onClick: () => void }) => <button className="btn ghost full" onClick={onClick}><Search size={17} /> {label}</button>

// ---------- Flight or train ----------

// Days count from the evening before the trip: 0 is Thursday for a Friday start.
type Leg = [day: number, time: string]
const LEGS = (id: TrainId): { leave: Leg; arrive: Leg; home: Leg } => {
  const [from, to] = TRAINS[id].times.split(' to ')
  return isAir(id) ? { leave: [1, from], arrive: [1, to], home: [3, '3:20 pm'] } : { leave: [0, from], arrive: [1, to], home: [4, to] }
}

/** A journey the way a ticket shows it: when you leave, when you arrive, and what happens in between. */
export function Ticket({ id, date }: { id: TrainId; date: DateId }) {
  const { leave, arrive, home } = LEGS(id), day = (d: number) => DATES[date].days[d].slice(0, 3)
  return <>
    <span className="ticket"><span><small>{day(leave[0])}</small><b>{leave[1]}</b><small>Guwahati</small></span>
      <span className="ride"><i />{isAir(id) ? '1 hr 10 min' : <><Moon size={14} fill="currentColor" /> Overnight</>}<i /></span>
      <span><small>{day(arrive[0])}</small><b>{arrive[1]}</b><small>Aizawl</small></span></span>
    <span className="ticket-back">Back home {day(home[0])}, {home[1]}</span>
  </>
}

/** Choosing something new means friends have not seen it yet. */
const pickRide = (train: TrainId) => setTrip((x) => ({ ...x, train, rides: [...new Set([...x.rides, train])], reviews: { ...x.reviews, travel: x.train === train ? x.reviews.travel : undefined } }))

export function Travel() {
  const t = useTrip()
  const date = t.date ?? 'ny', days = DATES[date].days
  const whole = (train: TrainId) => ({ ...t, train })
  const [more, setMore] = useState(false)
  const best = wantedRide(t)
  const extra = TRAINS.alliance.fare - TRAINS.ac3.fare
  const steps: Step[] = [
    ['Looking up flights', `Alliance Air from ${rupees(TRAINS.alliance.fare / 2)} and IndiGo from ${rupees(TRAINS.flight.fare / 2)}, one way`, ['Alliance Air 9I-783', 'IndiGo', 'Guwahati to Lengpui']],
    ['Looking up trains', `One night train, ${rupees(TRAINS.ac3.fare)} return in AC 3 Tier`, ['Train 15609', 'Sleeper', 'AC 3 Tier', 'AC 2 Tier']],
    ['Adding each to the whole trip', `${rupees(costs(whole('alliance')).each)} each by air, ${rupees(costs(whole('ac3')).each)} by train`, ['Travel', 'Stay', 'Car', 'Food']],
    ['Checking when you arrive', `${LEGS('ac3').arrive[1]} by train, ${LEGS('alliance').arrive[1]} by air`, [days[1]]],
  ]
  const { step, ready, seconds, skip } = useThinking('travel', steps.length, 1600)
  const morning = `${{ Fri: 'Friday', Sat: 'Saturday' }[days[1].slice(0, 3)]} morning`
  const reasons = (k: TrainId): Why[] => {
    const over = gapOf(whole(k)), money: Why[] = over ? [[false, `Puts the whole trip ${rupees(over)} over budget`]] : t.budget ? [[true, 'Whole trip stays within budget', true]] : []
    if (k === 'ac3') return [[true, `${rupees(extra)} cheaper than the best flight`, true], [true, `You sleep on the way and get ${morning} there`], ...money]
    if (k === 'sleeper') return [[true, 'The cheapest way to go', true], [false, 'No AC, and no bedding'], ...money]
    if (k === 'ac2') return [[true, 'Wider berths, with curtains'], [false, `${rupees(TRAINS.ac2.fare - TRAINS.ac3.fare)} more than AC 3 Tier`], ...money]
    if (k === 'alliance') return [[true, 'Cheapest flight, and only 1 hr 10 min'], [false, `You miss ${morning}`], ...money]
    return [[true, 'Leaves a little later in the day'], [false, `${rupees(TRAINS.flight.fare - TRAINS.alliance.fare)} more than Alliance Air`], ...money]
  }
  const head = (k: TrainId) => <span className="trip-top">{isAir(k) ? <Plane size={20} /> : <TrainFront size={20} />}<b className="grow">{TRAINS[k].trip}, {TRAINS[k].name}</b><b className="fare">{rupees(TRAINS[k].fare)}</b></span>
  const remove = (k: TrainId) => setTrip((x) => { const rides = x.rides.filter((r) => r !== k); return { ...x, rides, train: x.train === k ? rides[0] : x.train, reviews: { ...x.reviews, travel: x.train === k ? undefined : x.reviews.travel } } })
  return (
    <div className="screen">
      <Top title="Fly or take the train?" onBack={() => go('next-travel')} agent={ready ? ['needs', rideLine(best)] : undefined} />
      {!ready ? <div className="scroll"><Thinking steps={steps} step={step} seconds={seconds} onSkip={skip} /><div className="skeletons" aria-hidden="true"><i /></div></div> : <div className="scroll">
        <p className="big-line">{best === 'alliance' ? <>Flying takes <b>1 hr 10 min</b>. It costs {rupees(extra)} each more than the night train.</> : best === 'sleeper' ? <>Sleeper saves another <b>{rupees(TRAINS.ac3.fare - TRAINS.sleeper.fare)} each</b>, if you can do without AC.</> : <>The night train saves <b>{rupees(extra)} each</b>, and you're there <b>by morning</b>.</>}</p>
        <div className="stack" role="radiogroup" aria-label="How to get there">{t.rides.map((k) =>
          <Choice key={k} name={`${TRAINS[k].trip}, ${TRAINS[k].name}`} on={t.train === k} best={k === best} top={head(k)} reasons={reasons(k)} onPick={() => pickRide(k)} onRemove={t.rides.length > 1 ? () => remove(k) : undefined}><Ticket id={k} date={date} /></Choice>)}</div>
        <Explore label="Explore more flights and trains" onClick={() => setMore(true)} />
        <Worked steps={steps} seconds={t.thought.travel} />
        <p className="hint">Prices are per person, both ways. Flights are twice the starting fare on <a href={FLIGHT_SOURCE} target="_blank" rel="noreferrer">Cleartrip's route page</a>. Train fares and the flight home time are samples.</p>
      </div>}
      {ready && <div className="dock"><button className="btn" onClick={() => askFriends('travel')}><Users size={17} /> {t.reviews.travel ? 'Back to the review' : 'Ask friends to review'}</button><TripTotal t={t} /></div>}
      {more && <Sheet title="More ways to get there" onClose={() => setMore(false)} footer={<button className="btn" onClick={() => setMore(false)}>Done</button>}>
        <div className="stack">{(Object.keys(TRAINS) as TrainId[]).filter((k) => !t.rides.includes(k)).map((k) => <div key={k} className="option trip still">{head(k)}<Ticket id={k} date={date} /><div className="row spread"><small>{reasons(k)[1][1]}</small><button className="keep" aria-label={`Add ${TRAINS[k].name}`} onClick={() => setTrip((x) => ({ ...x, rides: [...x.rides, k] }))}><Plus size={15} /> Add</button></div></div>)}</div>
        {t.rides.length === Object.keys(TRAINS).length && <p>You're already comparing everything I found.</p>}
      </Sheet>}
    </div>
  )
}

// ---------- The stay ----------

const ICON: Record<Reply, ReactNode> = { yes: <Check size={15} strokeWidth={3} />, part: <CircleAlert size={18} />, none: <CircleHelp size={18} /> }

/** The questions the agent put to a property, with each answer as it came back. */
export const StayAnswers = ({ t, id }: { t: Trip; id: StayId }) => (
  <ul className="answers">{stayAnswers(t, id).map((x) => (
    <li key={x.q} className={x.reply}><span className="ans-icon">{ICON[x.reply]}</span><div><p>{x.q}</p><b>{x.a}</b></div></li>))}</ul>
)

export function StayStep() {
  const t = useTrip()
  const [more, setMore] = useState(false)
  const [asked, setAsked] = useState<StayId | null>(null)
  const n = active(t).length, ids = Object.keys(STAYS) as StayId[]
  const at = (id: StayId): Trip => ({ ...t, stay: id, rooms: fitRooms(id, n) ?? t.rooms })
  const nightly = (id: StayId) => { const r = at(id).rooms; return nightFor(t, id, r) / n }
  const pickOf = wantedStay(t)
  // Clara always asks the ridge homestay, and compares the others with it.
  const best: StayId = 'hillcrest'
  const steps: Step[] = [
    ['Finding hotels with room for all of you', `${ids.length} have space for ${n} on your dates`, ids.map((i) => STAYS[i].name)],
    ...stayAnswers(t, best).slice(0, 4).map((x): Step => [`Asking ${STAYS[best].name}: ${x.q}`, x.a]),
    ['Asking the others too', 'Two are listed, but have not replied yet', [STAYS.tlangview.name, STAYS.skyline.name]],
  ]
  const { step, ready, seconds, skip } = useThinking('stay', steps.length, 1300)
  useEffect(() => { if (ready) agentLog(`asked ${STAYS[best].name} ${stayAnswers(t, best).length} questions`) }, [ready]) // the first answer is the one to log
  const reasons = (id: StayId): Why[] => {
    const over = gapOf(at(id)), s = STAYS[id], extra = Math.round(nightly(id) - nightly(best))
    const sure: Why = stayStatus(t, id).check === 'confirmed' ? [true, 'They confirmed your rooms', true] : [false, s.bookable ? 'Listed, but no reply about rooms yet' : "Nobody picked up, and it can't be booked here"]
    const money: Why[] = over ? [[false, `Puts the whole trip ${rupees(over)} over budget`]] : []
    if (id === 'hillcrest') return [[true, 'On the ridge, so sunrise and stars need no drive'], sure, [true, 'The cheapest you can book here', true], ...money]
    if (id === 'tlangview') return [[true, 'In the centre, close to restaurants'], [false, `${rupees(extra)} more a night each, and a drive for sunrise`], sure, ...money]
    if (id === 'skyline') return [[true, 'Room heaters, for cold nights'], [false, `${rupees(extra)} more a night each`], sure, ...money]
    return [[true, 'The lowest price', true], sure]
  }
  const pick = (id: StayId) => setTrip((x) => {
    if (x.stay === id) return x
    return { ...x, stay: id, rooms: fitRooms(id, n) ?? x.rooms, reviews: { ...x.reviews, stay: undefined } }
  })
  const remove = (id: StayId) => { const left = t.stays.filter((s) => s !== id); if (t.stay === id) pick(left[0]); setTrip((x) => ({ ...x, stays: x.stays.filter((s) => s !== id) })) }
  const head = (id: StayId) => <span className="stay-top"><Thumb name={id} /><span className="grow"><b>{STAYS[id].name}</b><small>{STAYS[id].area} · {STAYS[id].perks.join(' · ')}</small></span><span className="fare"><b>{rupees(nightly(id))}</b><small>a night each</small></span></span>
  const send = () => {
    const id = t.stay
    if (stayStatus(t, id).check === 'confirmed') setTrip((x) => ({ ...x, stayOk: [...new Set([...x.stayOk, id])] }))
    // A listed hotel gets asked while friends are looking.
    else later(2600, () => setTrip((y) => (y.stay === id && !y.stayOk.includes(id) ? log({ ...y, stayOk: [...y.stayOk, id] }, STAYS[id].name, 'confirmed the rooms') : y)))
    askFriends('stay')
  }
  return (
    <div className="screen">
      <Top title="Where will you stay?" onBack={() => go('next-stay')} agent={ready ? ['needs', stayLine(pickOf)] : undefined} />
      {!ready ? <div className="scroll"><Thinking steps={steps} step={step} seconds={seconds} onSkip={skip} /><div className="skeletons" aria-hidden="true"><i /></div></div> : <div className="scroll">
        <p className="big-line">{pickOf === 'tlangview' ? <>In the centre, you're <b>close to restaurants</b>.</> : pickOf === 'skyline' ? <>These rooms have <b>heaters</b> for cold nights.</> : <>On the ridge, you wake up to <b>sunrise</b> and see <b>stars</b> without driving.</>}</p>
        <div className="stack" role="radiogroup" aria-label="Where to stay">{t.stays.map((id) =>
          <Choice key={id} name={STAYS[id].name} on={t.stay === id} best={id === pickOf} top={head(id)} reasons={reasons(id)} onPick={() => pick(id)} onRemove={t.stays.length > 1 ? () => remove(id) : undefined} />)}</div>
        <button className="link wide" onClick={() => setAsked(t.stay)}>See what I asked {STAYS[t.stay].name}</button>
        <Explore label="Explore more hotels" onClick={() => setMore(true)} />
        <Worked steps={steps} seconds={t.thought.stay} />
        <p className="hint">The hotels, prices and answers here are samples. No hotel was contacted.</p>
      </div>}
      {ready && <div className="dock"><button className="btn" onClick={send}><Users size={17} /> {t.reviews.stay ? 'Back to the review' : 'Ask friends to review'}</button><TripTotal t={t} rooms /></div>}
      {asked && <Sheet title={`What I asked ${STAYS[asked].name}`} onClose={() => setAsked(null)}><StayAnswers t={t} id={asked} /><p className="hint">Simulated answers. No hotel was contacted.</p></Sheet>}
      {more && <Sheet title="More hotels" onClose={() => setMore(false)} footer={<button className="btn" onClick={() => setMore(false)}>Done</button>}>
        <div className="stack">{ids.filter((id) => !t.stays.includes(id)).map((id) => <div key={id} className="option trip still">{head(id)}<ul className="whys">{reasons(id).map((r) => { const [g, x] = r; return <li key={x} className={whyClass(r)}>{g ? <Check size={16} /> : <X size={16} />}<span>{x}</span></li> })}</ul>
          <div className="row spread"><small>{STAYS[id].bookable ? 'Sample hotel' : "Can't be booked on Cleartrip"}</small><button className="keep" disabled={!STAYS[id].bookable} aria-label={`Add ${STAYS[id].name}`} onClick={() => setTrip((x) => ({ ...x, stays: [...x.stays, id] }))}><Plus size={15} /> Add</button></div></div>)}</div>
      </Sheet>}
    </div>
  )
}
