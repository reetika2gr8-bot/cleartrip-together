import { useState } from 'react'
import { Check, Lightbulb, LoaderCircle, Plane, Smartphone, TrainFront } from 'lucide-react'
import { AgentMark, AgentStrip, Top } from './agent'
import { EATS, PLACES, STAYS, TRAINS } from './engine/data'
import { active, costs, gapOf, isAir, nameOf, rupees } from './engine/engine'
import type { EatId, Idea, Member, PlaceId, StayId, Topic, TrainId, Trip } from './engine/types'
import { dayStops } from './places'
import { Ticket } from './decide'
import { answerIdea, ideaName, log, looksGood, setTrip, suggestIdea, topicName, useTrip, withIdea } from './store'
import { Avatar, Delta, Sheet, Thumb } from './ui'

const go = (stage: Trip['stage']) => setTrip((t) => ({ ...t, stage }))
const TITLE: Record<Topic, string> = { places: 'Do the days look good?', travel: 'Is everyone fine with this?', stay: 'Is this the right hotel?' }
const NEXT: Record<Topic, { stage: Trip['stage']; button: string }> = { places: { stage: 'next-travel', button: 'Finalise the itinerary' }, travel: { stage: 'next-stay', button: 'Finalise the travel' }, stay: { stage: 'plan', button: 'Finalise the hotel' } }

/** The part of the trip under review, small enough to read on a phone in one look. */
function Summary({ t, topic }: { t: Trip; topic: Topic }) {
  if (topic === 'places') return <ul className="mini-days">{dayStops(t).map((d) => <li key={d.day}><b>{d.day}</b><p>{d.slots.map((s) => s.text).join(', ') || 'Free'}</p></li>)}</ul>
  if (topic === 'travel') return <div className="option trip still"><span className="trip-top">{isAir(t.train) ? <Plane size={20} /> : <TrainFront size={20} />}<b className="grow">{TRAINS[t.train].trip}, {TRAINS[t.train].name}</b><b className="fare">{rupees(TRAINS[t.train].fare)}</b></span><Ticket id={t.train} date={t.date ?? 'ny'} /></div>
  const s = STAYS[t.stay]
  return <div className="option still"><Thumb name={t.stay} /><div className="grow"><b>{s.name}</b><p>{s.area} · {s.perks.join(' · ')}</p></div></div>
}

/** What Clara makes of a friend's idea, worked out on the real plan. */
function take(t: Trip, i: Idea) {
  const next = withIdea(t, i), over = gapOf(next)
  const about = i.kind === 'ride' ? `${TRAINS[i.item as TrainId].note}.` : i.kind === 'stay' ? `${STAYS[i.item as StayId].check === 'confirmed' ? 'They confirmed the rooms.' : "They haven't confirmed the rooms yet."}` : i.kind === 'eat' ? 'It fits a free gap in your day.' : `${PLACES[i.item as PlaceId].driveMins ? `It adds about ${Math.round(PLACES[i.item as PlaceId].driveMins / 6) / 10} hours of driving.` : 'It adds no driving.'}`
  return { delta: costs(next).each - costs(t).each, text: `${about}${over ? ` It would put you ${rupees(over)} over budget.` : ''}`, fits: !over && t.budget !== null }
}

const Place = ({ who, t, topic }: { who: Member; t: Trip; topic: Topic }) => {
  const r = t.reviews[topic], idea = r?.ideas.find((i) => i.who === who.name), ok = r?.ok.includes(who.id)
  return <li className={ok ? 'yes' : ''}><Avatar name={who.name} dim={!ok && !idea} /><b className="grow">{who.name}</b><small>{ok ? <><Check size={14} /> Looks good</> : idea ? <><Lightbulb size={14} /> Has an idea</> : <><LoaderCircle size={13} className="spin" /> Looking</>}</small></li>
}

/** The coordinator's side: replies come in, ideas get a yes or no, and nobody can hold things up. */
export function GroupReview({ topic, openFriend }: { topic: Topic; openFriend: (id: string) => void }) {
  const t = useTrip()
  const r = t.reviews[topic] ?? { ok: [], ideas: [] }
  const friends = active(t).slice(1)
  const replied = friends.filter((m) => r.ok.includes(m.id) || r.ideas.some((i) => i.who === m.name)).length
  const open = r.ideas.filter((i) => i.state === 'open'), all = replied === friends.length
  const next = NEXT[topic]
  const finish = () => setTrip((x) => log({ ...x, stage: next.stage, ...(topic === 'stay' ? { version: x.version } : {}) }, 'Aarav', `finalised the ${topicName(x, topic)}`))
  return (
    <div className="screen">
      <Top title="Friends are reviewing" onBack={() => go(topic === 'places' ? 'route' : topic)} sub={`The ${topicName(t, topic)}`}
        agent={open.length ? ['needs', `${open[0].who} has an idea. Want it?`] : all ? ['needs', 'Everyone has replied'] : ['working', `Collecting replies, ${replied} of ${friends.length}`, replied / friends.length]} />
      <div className="scroll">
        {r.ideas.map((i) => { const k = take(t, i); return i.state === 'open' ? (
          <section key={i.id} className="idea"><div className="incoming"><Avatar name={i.who} /><p>{i.note}</p></div>
            <div className="reason"><AgentMark size={20} /><div><b>{nameOf2(i)} <Delta value={k.delta} /></b> {k.text}{k.fits && <span className="good"> Still within budget.</span>}</div></div>
            <div className="row"><button className="btn ghost" onClick={() => answerIdea(topic, i.id, false)}>Not now</button><button className="btn grow" onClick={() => answerIdea(topic, i.id, true)}>{i.kind === 'ride' || i.kind === 'stay' ? 'Switch to it' : 'Add it'}</button></div></section>
        ) : <p key={i.id} className={'idea-done ' + i.state}><Avatar name={i.who} /><span><b>{nameOf2(i)}</b> {i.state === 'added' ? 'is in the plan now' : 'left out, and Clara told ' + i.who}</span></p> })}
        <section><h2>Your friends</h2><ul className="replies">{friends.map((m) => <Place key={m.id} who={m} t={t} topic={topic} />)}</ul></section>
        <section><h2>What they see</h2><Summary t={t} topic={topic} /></section>
        <p className="hint">Replies are simulated. Zoya's phone is real, so you can answer from there.</p>
      </div>
      <div className="dock">
        {open.length > 0 ? <p className="hint center">Say yes or no to {open[0].who}'s idea first.</p> : !all && <p className="hint center">{friends.length - replied} still looking. You don't have to wait.</p>}
        <button className="btn" disabled={open.length > 0} onClick={finish}>{next.button}</button>
        <button className="btn ghost" onClick={() => openFriend('zoya')}><Smartphone size={17} /> See Zoya's phone</button>
      </div>
    </div>
  )
}
const nameOf2 = (i: Idea) => { const s = ideaName(i); return s[0].toUpperCase() + s.slice(1) }

/** A friend's side: look, say it's good, or suggest something from what Clara found. */
export function FriendReview({ me, topic }: { me: Member; topic: Topic }) {
  const t = useTrip()
  const [picking, setPicking] = useState(false)
  const r = t.reviews[topic] ?? { ok: [], ideas: [] }
  const ok = r.ok.includes(me.id), mine = r.ideas.filter((i) => i.who === me.name), others = r.ideas.filter((i) => i.who !== me.name)
  const options: { kind: Idea['kind']; item: string; name: string; why: string; note: string }[] =
    topic === 'travel' ? (Object.keys(TRAINS) as TrainId[]).filter((k) => k !== t.train).map((k) => ({ kind: 'ride', item: k, name: `${TRAINS[k].trip}, ${TRAINS[k].name}`, why: TRAINS[k].note, note: `Could we take the ${TRAINS[k].trip.toLowerCase()}, ${TRAINS[k].name}, instead?` }))
    : topic === 'stay' ? (Object.keys(STAYS) as StayId[]).filter((k) => k !== t.stay && STAYS[k].bookable).map((k) => ({ kind: 'stay', item: k, name: STAYS[k].name, why: `${STAYS[k].area} · ${STAYS[k].perks.join(' · ')}`, note: `Could we stay at ${STAYS[k].name} instead?` }))
    : [...(Object.keys(PLACES) as PlaceId[]).filter((k) => !t.places.includes(k)).map((k) => ({ kind: 'place' as const, item: k, name: nameOf(k), why: PLACES[k].why, note: `Can we add ${nameOf(k)}?` })),
        ...(Object.keys(EATS) as EatId[]).filter((k) => !t.eats.includes(k) && (!EATS[k].near || t.places.includes(EATS[k].near))).map((k) => ({ kind: 'eat' as const, item: k, name: nameOf(k), why: EATS[k].why, note: `Can we add ${nameOf(k)}?` }))]
  return (
    <div className="screen">
      <div className="scroll">
        <p className="kicker live"><i /> Live</p>
        <h1>{TITLE[topic]}</h1>
        <p className="muted">Aarav asked you to check this before it's final.</p>
        <Summary t={t} topic={topic} />
        <div className="friend-agent"><AgentStrip state="done" text={`${rupees(costs(t).each)} each for the whole trip, so far`} /></div>
        {mine.map((i) => <p key={i.id} className={'idea-done ' + i.state}><Avatar name={me.name} /><span><b>{nameOf2(i)}</b> {i.state === 'open' ? 'sent to Aarav' : i.state === 'added' ? 'is in the plan now' : "didn't make it this time"}</span></p>)}
        {others.length > 0 && <section><h2>From your friends</h2>{others.map((i) => <p key={i.id} className={'idea-done ' + i.state}><Avatar name={i.who} /><span>{i.who} suggested <b>{ideaName(i)}</b>{i.state === 'added' ? '. Aarav said yes' : i.state === 'declined' ? '. Not this time' : ''}</span></p>)}</section>}
      </div>
      <div className="dock">
        <button className={'btn ' + (ok ? 'done' : '')} disabled={ok} onClick={() => looksGood(topic, me.id)}>{ok ? <><Check size={18} /> You said it looks good</> : 'Looks good to me'}</button>
        <button className="btn ghost" onClick={() => setPicking(true)}><Lightbulb size={17} /> Suggest a change</button>
      </div>
      {picking && <Sheet title="What would you like?" onClose={() => setPicking(false)}>
        <p className="hint">Aarav gets your idea, with what it does to the price.</p>
        <div className="stack">{options.map((o) => { const sent = r.ideas.some((i) => i.item === o.item && i.state === 'open'); return (
          <button key={o.item} className="option" disabled={sent} onClick={() => { suggestIdea(topic, { who: me.name, kind: o.kind, item: o.item, note: o.note }); setPicking(false) }}><div className="grow"><b>{o.name}</b><p>{o.why}</p></div><div className="right">{sent ? 'Suggested' : <Delta value={costs(withIdea(t, o)).each - costs(t).each} />}</div></button>) })}</div>
      </Sheet>}
    </div>
  )
}
