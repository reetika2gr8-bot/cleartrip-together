import { useState } from 'react'
import { Check, Coffee, Heart, MapPin, Plane, Search, TrainFront, Utensils } from 'lucide-react'
import { AgentMark } from './agent'
import { Leg, Rows } from './booked'
import { StayAnswers } from './decide'
import { DATES, EATS, EXTRAS, JOURNEYS, NIGHTS, PLACES, STAYS, TRAINS } from './engine/data'
import { active, costs, isAir, itinerary, nightFor, rupees, stayStatus, type Slot } from './engine/engine'
import type { Idea, Member, Topic, Trip } from './engine/types'
import { Explore, FindSheet } from './explore'
import { TripMap } from './map'
import { dayStops } from './places'
import { exploring, ideaTitle, looksGood, loveStop, useTrip, withIdea } from './store'
import { Avatar, Photo, Thumb, photoOf } from './ui'

const hours = (mins: number) => (mins >= 60 ? `${Math.round(mins / 6) / 10} hr` : `${mins} min`)
const idOf = (s: Slot) => (s.place ?? s.eat ?? s.own)!
/** The stop that gets the day's large picture. */
const STAR: string[] = ['reiek', 'vantawng', 'hmuifang', 'durtlang', 'falkawn', 'tamdil', 'temple']

function about(s: Slot): { why: string; facts: string } {
  if (s.place) { const p = PLACES[s.place]; return { why: p.why, facts: [p.visit, p.driveMins ? `${hours(p.driveMins)} return drive` : p.distance, p.fee ? 'entry fee' : ''].filter(Boolean).join(' · ') } }
  if (s.eat) { const e = EATS[s.eat]; return { why: e.why, facts: `${e.what} · about ${rupees(e.cost)}` } }
  const x = EXTRAS[s.own!]
  return x ? { why: x.why, facts: x.what } : { why: "Clara hasn't checked this one yet.", facts: '' }
}

/** One stop. The day's main one has a large picture, the others a small one. Tapping opens everything known about it. */
function Stop({ s, big, loved, by, onOpen, onLove }: { s: Slot; big: boolean; loved: boolean; by?: string; onOpen: () => void; onLove: () => void }) {
  const id = idOf(s), a = about(s), food = !!s.eat || EXTRAS[id]?.group === 'eat', Icon = !food ? MapPin : /caf|coffee/i.test(a.facts) ? Coffee : Utensils
  return (
    <li className={'trip-stop ' + (big ? 'big' : '')}>
      {big && <Photo name={id} />}
      <button className="stop-main" onClick={onOpen}>{!big && (photoOf(id) ? <Thumb name={id} /> : <span className="row-icon"><Icon size={21} /></span>)}
        <span className="grow"><time>{s.time}</time><b>{s.text}</b>{a.facts && <small>{a.facts}</small>}<span className="stop-why">{a.why}</span>
          {s.note?.startsWith('In time') && <small className="good">{s.note}</small>}{by && <small>{by}'s idea</small>}</span></button>
      <button className={'love ' + (loved ? 'on' : '')} aria-pressed={loved} aria-label={`Love ${s.text}`} onClick={onLove}><Heart size={20} fill={loved ? 'currentColor' : 'none'} /></button>
    </li>
  )
}

function Itinerary({ t, me, ideas, onOpen }: { t: Trip; me: Member; ideas: Idea[]; onOpen: (id: string) => void }) {
  const days = dayStops(t), full = itinerary(t), loves = t.reviews.places?.loves ?? {}
  const open = ideas.filter((i) => i.state === 'open')
  // An idea waiting for Aarav is shown on the day it would fall on.
  const lands = open.filter((i) => !i.drop).map((i) => ({ i, day: dayStops(withIdea(t, i)).find((d) => d.slots.some((s) => idOf(s) === i.item))?.day }))
  const who = (i: Idea) => (i.who === me.name ? 'You' : i.who)
  return <>
    {days.map((d, n) => {
      const drive = d.slots.reduce((a, s) => a + (s.place ? PLACES[s.place].driveMins : 0), 0), star = STAR.find((x) => d.slots.some((s) => idOf(s) === x))
      const meta = [d.slots[0] && `Starts ${d.slots[0].time}`, drive ? `${hours(drive)} driving` : d.slots.length ? 'No long drives' : ''].filter(Boolean).join(' · ')
      return (
        <section className="trip-day" key={d.day}><header><h2>Day {n + 1}, {full.find((f) => f.day === d.day)!.title.replace(/^./, (c) => c.toLowerCase()).replace(/^reiek/, 'Reiek')}</h2><p>{d.day}{meta && ` · ${meta}`}</p></header>
          {d.slots.length === 0 && <p className="muted">Nothing planned. A free day.</p>}
          <ol>{d.slots.map((s) => <Stop key={idOf(s)} s={s} big={idOf(s) === star} loved={!!loves[idOf(s)]?.includes(me.name)} by={ideas.find((i) => i.item === idOf(s) && i.state === 'added' && !i.drop)?.who} onOpen={() => onOpen(idOf(s))} onLove={() => { exploring.add(me.id); loveStop(idOf(s), me.name) }} />)}</ol>
          {lands.filter((x) => x.day === d.day).map(({ i }) => <p key={i.id} className="idea-done open"><Avatar name={i.who} /><span>{who(i)} suggested <b>{ideaTitle(i)}</b>. Waiting for Aarav</span></p>)}
          {open.filter((i) => i.drop && d.slots.some((s) => idOf(s) === i.item)).map((i) => <p key={i.id} className="idea-done open"><Avatar name={i.who} /><span>{who(i)} asked to take out <b>{ideaTitle(i)}</b>. Waiting for Aarav</span></p>)}
        </section>)
    })}
    <section><h2>Where it all is</h2><TripMap places={t.places} /></section>
  </>
}

function Ride({ t }: { t: Trip }) {
  const d = DATES[t.date ?? 'ny'].days, air = isAir(t.train), j = JOURNEYS[air ? 'air' : 'rail'], r = TRAINS[t.train], [leave, arrive] = r.times.split(' to ')
  const name = (way: 'out' | 'back') => (t.train === 'flight' ? `IndiGo, direct${way === 'back' ? ' (sample time)' : ''}` : j[way].name)
  return <>
    <section className="booking"><header>{air ? <Plane size={22} /> : <TrainFront size={22} />}<b>{r.trip}, {r.name}</b><b className="fare">{rupees(r.fare)}</b></header>
      <Leg title="Going" name={name('out')} takes={j.out.takes} from={[d[air ? 1 : 0], leave, 'Guwahati', j.home]} to={[d[1], arrive, j.there, j.code]} />
      <Leg title="Coming back" name={name('back')} takes={j.back.takes} from={[d[3], j.back.leave, j.there, j.code]} to={[d[air ? 3 : 4], j.back.arrive, 'Guwahati', j.home]} />
      <Rows rows={[['On board', r.note], ['When you get in', air ? 'Afternoon on day 1, an hour from the city' : 'Morning on day 1, with the whole day ahead'], ['Your cost', `${rupees(r.fare)} each, both ways (sample)`]]} /></section>
  </>
}

function Hotel({ t }: { t: Trip }) {
  const d = DATES[t.date ?? 'ny'].days, s = STAYS[t.stay], n = active(t).length, sure = stayStatus(t, t.stay).check === 'confirmed'
  return <>
    <section className="booking"><Rows rows={[['Where', s.area], ['Nights', `${NIGHTS} nights, ${d[1]} to ${d[3]}`], ['What it has', s.perks.join(', ')], ['Your cost', `${rupees(nightFor(t, t.stay, t.rooms) / n)} a night each`]]} /></section>
    <section><h2>What Clara asked them</h2>{sure && <p className="good"><Check size={15} /> They confirmed your rooms</p>}<StayAnswers t={t} id={t.stay} /><p className="hint">A sample hotel with simulated answers.</p></section>
  </>
}

const ASK: Record<Topic, string> = { places: "Tap any stop to see more, then tell Aarav what you think.", travel: 'Is this fine for you? Tell Aarav before it’s final.', stay: 'Would you be happy here? Tell Aarav before it’s final.' }

/** A friend's side: see the trip properly first, then say it's good, love a stop, or suggest a change. */
export function FriendReview({ me, topic }: { me: Member; topic: Topic }) {
  const t = useTrip()
  const [picking, setPicking] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const r = t.reviews[topic] ?? { ok: [], ideas: [] }, ok = r.ok.includes(me.id), each = costs(t).each, date = DATES[t.date ?? 'ny']
  const own = t.own ?? [], stops = t.places.length + own.filter((o) => o.group === 'see').length, food = t.eats.length + own.filter((o) => o.group === 'eat').length
  // On the itinerary, ideas still open or accepted already show on their day.
  const listed = r.ideas.filter((i) => topic !== 'places' || i.state === 'declined' || (i.drop && i.state === 'added'))
  if (picking) return <Explore me={me} topic={topic} onClose={() => setPicking(false)} />
  const hero = topic === 'stay' ? t.stay : 'aizawl'
  const title = topic === 'places' ? 'Your three days in Aizawl' : topic === 'travel' ? `Getting there by ${isAir(t.train) ? 'flight' : 'night train'}` : STAYS[t.stay].name
  return (
    <div className="screen">
      <div className="scroll friend-look">
        <div className={'hero ' + (topic === 'travel' ? 'low' : '')}><Photo name={hero} kind="peak"><h1>{title}</h1><p>{date.label}, {active(t).length} friends</p></Photo></div>
        <p className="big-ask">{ASK[topic]}</p>
        {topic === 'places' && <dl className="at-glance"><div><dt>Places</dt><dd>{stops}</dd></div><div><dt>Food stops</dt><dd>{food}</dd></div><div><dt>Each, so far</dt><dd>{rupees(each)}</dd></div></dl>}
        {topic === 'places' ? <Itinerary t={t} me={me} ideas={r.ideas} onOpen={setOpen} /> : topic === 'travel' ? <Ride t={t} /> : <Hotel t={t} />}
        {topic !== 'places' && <p className="reason"><AgentMark size={20} /><span>With this, the whole trip is <b>{rupees(each)} each</b> so far.</span></p>}
        {listed.length > 0 && <section><h2>What friends said</h2>{listed.map((i) => <p key={i.id} className={'idea-done ' + i.state}><Avatar name={i.who} /><span>{i.who === me.name ? 'You' : i.who} {i.drop ? 'asked to take out' : 'suggested'} <b>{ideaTitle(i)}</b>. {i.state === 'open' ? 'Waiting for Aarav' : i.state === 'added' ? 'Aarav said yes' : 'Not this time'}</span></p>)}</section>}
      </div>
      <div className="dock">
        <button className={'btn ' + (ok ? 'done' : '')} disabled={ok} onClick={() => looksGood(topic, me.id)}>{ok ? <><Check size={18} /> You said it looks good</> : 'Looks good to me'}</button>
        <button className="btn ghost" onClick={() => { exploring.add(me.id); setPicking(true) }}><Search size={17} /> Explore and suggest a change</button>
      </div>
      {open && <FindSheet me={me} topic={topic} item={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
