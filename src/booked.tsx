import { Car, Check, ChevronDown, IdCard, Plane, TrainFront } from 'lucide-react'
import { CARS, DATES, JOURNEYS, NIGHTS, STAYS, TRAINS } from './engine/data'
import { active, costs, isAir, roomText, rupees } from './engine/engine'
import type { FeedItem } from './engine/types'
import { AGENT, useTrip } from './store'
import { Delta, FeedWho, Money, Photo, Thumb } from './ui'

type End = [day: string, time: string, place: string, code: string]
const Leg = ({ title, name, from, to, takes }: { title: string; name: string; from: End; to: End; takes: string }) => {
  const end = ([day, time, place, code]: End) => <span><small>{day}</small><b>{time}</b><small>{place} ({code})</small></span>
  return <div className="leg"><p><span>{title}</span><b>{name}</b></p><span className="ticket">{end(from)}<span className="ride"><i />{takes}<i /></span>{end(to)}</span></div>
}
const Rows = ({ rows }: { rows: [string, string][] }) => <dl className="booking-rows">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>

/** What people did, without things that were added and then taken out again. */
export function storyOf(feed: FeedItem[]) {
  const kept: FeedItem[] = [], flips = new Map<string, FeedItem[]>()
  for (const f of feed.slice().reverse()) {
    const item = f.text.match(/^(?:added|removed) (.+)$/)?.[1]
    if (item) flips.set(item, [...(flips.get(item) ?? []), f])
    if (item || f.pieces.length || f.who === AGENT || f.delta !== undefined || /chose|booked/.test(f.text)) kept.push(f)
  }
  const idle = new Set([...flips.values()].flatMap((l) => (l.length % 2 ? l.slice(0, -1) : l)))
  return kept.filter((f) => !idle.has(f))
}

/** The end of the trip planning: what is booked, everything needed on the day, and what is left to do. */
export function Booked({ onTrips }: { onTrips: () => void }) {
  const t = useTrip()
  const c = costs(t), n = active(t).length, d = DATES[t.date ?? 'ny'].days, s = STAYS[t.stay], air = isAir(t.train), j = JOURNEYS[air ? 'air' : 'rail']
  const ride = air ? 'flights' : 'trains', story = storyOf(t.feed)
  const total = (key: string) => rupees(c.lines.find((l) => l.key === key)!.total)
  const [leave, arrive] = TRAINS[t.train].times.split(' to ')
  const number = (way: 'out' | 'back') => (t.train === 'flight' ? 'IndiGo, direct' : j[way].name)
  const coach = { ac3: 'B2', sleeper: 'S4', ac2: 'A1' }[t.train as 'ac3'], seats = `${air ? 12 : 17} to ${(air ? 12 : 17) + n - 1}`
  return (
    <div className="screen">
      <div className="scroll booked"><div className="booked-art"><Photo name="stars" kind="stars"><h1>You're all booked!</h1></Photo><div className="stamp"><Check size={30} strokeWidth={3} /></div></div>
        <div className="booked-sum"><p>Your {ride} and hotel in Aizawl are confirmed for {n} friends, {DATES[t.date ?? 'ny'].label}.</p>
          <p className="muted"><Money value={c.each} /> each for the whole trip. {rupees(c.bookable)} of the total is booked here.</p></div>
        <div><h2>Below are your booking details</h2><p className="hint">Demo booking. No seats or rooms were really booked, and the {air ? 'PNR, seat' : 'PNR, berth'} and booking numbers are samples.{t.train === 'flight' && ' The flight home time is a sample too.'}</p></div>

        <section className="booking" aria-label={air ? 'Flights' : 'Trains'}>
          <header>{air ? <Plane size={22} /> : <TrainFront size={22} />}<b>{air ? 'Flights' : 'Trains'}, both ways</b><span className="good"><Check size={15} /> Booked</span></header>
          <Leg title="Going" name={number('out')} takes={j.out.takes} from={[d[air ? 1 : 0], leave, 'Guwahati', j.home]} to={[d[1], arrive, j.there, j.code]} />
          <Leg title="Coming back" name={number('back')} takes={j.back.takes} from={[d[3], j.back.leave, j.there, j.code]} to={[d[air ? 3 : 4], j.back.arrive, 'Guwahati', j.home]} />
          <Rows rows={[
            ...(air ? [] : [['Class', TRAINS[t.train].name] as [string, string]]),
            [air ? 'Seats' : 'Coach, berths', air ? seats : `${coach}, ${seats}`],
            ['Travellers', active(t).map((m) => m.name).join(', ')],
            ['PNR', 'SAMPLE-0001'],
            ['Fare', `${total('train')} for ${n}, both ways`],
            ['On the way back', air ? `Leave for Lengpui by 12:30 pm on ${d[3]}` : `Leave for Sairang by 4:00 pm on ${d[3]}`],
          ]} />
        </section>

        <section className="booking" aria-label="Hotel">
          <header><Thumb name={t.stay} /><div className="grow"><b>{s.name}</b><small>{s.area}{s.area.includes('Aizawl') ? '' : ', Aizawl'}</small></div><span className="good"><Check size={15} /> Booked</span></header>
          <div className="stay-dates"><div><small>Check-in</small><b>{d[1]}</b><span>From {air ? '3:30 pm' : '11:00 am'}</span></div><i>{NIGHTS} nights</i><div><small>Check-out</small><b>{d[3]}</b><span>By 11:00 am</span></div></div>
          <Rows rows={[['Rooms', roomText(t.rooms)], ['Guests', `${n} adults`], ['Good to know', s.perks.join(', ')], ['Booking ID', 'SAMPLE-0002'], ['Price', `${total('stay')} for ${NIGHTS} nights`]]} />
        </section>

        <section><h2>Left to do when you arrive</h2><ul className="book-list">
          <li><IdCard size={20} /><div className="grow"><b>Inner Line Permits</b><p>Needed if you’re from outside Mizoram. Carry a photo ID to the counter {air ? 'in Lengpui airport' : 'in Sairang station'}.</p></div></li>
          <li><Car size={20} /><div className="grow"><b>{CARS[t.car].name} with driver</b><p>Hire it for {n} people and 3 days. About {total('car')} in all.</p></div></li></ul></section>

        <details className="who-did"><summary><span className="grow">Who did what</span><small>{story.length} updates</small><ChevronDown size={18} /></summary>
          <ul className="feed long">{story.map((f) => <li key={f.id}><FeedWho who={f.who} text={f.text} />{f.delta !== undefined && <Delta value={f.delta} />}</li>)}</ul></details>
      </div>
      <div className="dock"><button className="btn" onClick={onTrips}>See it in My Trips</button></div>
    </div>
  )
}
