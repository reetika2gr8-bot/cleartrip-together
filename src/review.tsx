import { useState } from 'react'
import { Check, Lightbulb, LoaderCircle, Plane, Search, Smartphone, TrainFront } from 'lucide-react'
import { AgentMark, AgentStrip, Top } from './agent'
import { EXTRAS, PLACES, STAYS, TRAINS } from './engine/data'
import { active, costs, gapOf, isAir, rupees } from './engine/engine'
import type { Idea, Member, PlaceId, StayId, Topic, TrainId, Trip } from './engine/types'
import { dayStops } from './places'
import { Ticket } from './decide'
import { Explore } from './explore'
import { answerIdea, exploring, ideaName, log, looksGood, setTrip, topicName, useTrip, withIdea } from './store'
import { Avatar, Delta, Thumb } from './ui'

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
function take(t: Trip, i: Idea, topic: Topic) {
  const next = withIdea(t, i), over = gapOf(next)
  // An idea typed in for travel or a hotel: there is nothing here to look it up in.
  if (i.kind === 'own' && topic !== 'places') return { delta: null, text: "I can't check seats, rooms or prices for this one, so the plan stays as it is.", fits: false }
  if (i.drop) return { delta: costs(next).each - costs(t).each, text: 'It frees up some time that day.', fits: false }
  if (i.kind === 'own') {
    const day = dayStops(next).find((d) => d.slots.some((s) => s.own === i.item)), at = day?.slots.find((s) => s.own === i.item)?.time, x = EXTRAS[i.item]
    return { delta: x ? costs(next).each - costs(t).each : null, text: `${x ? '' : "I haven't checked its price or hours. "}There's room for it on ${day?.day.slice(0, 3)} at ${at}.${x?.watch ? ` ${x.watch}.` : ''}${over ? ` It would put you ${rupees(over)} over budget.` : ''}`, fits: !!x && !over && t.budget !== null }
  }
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
        {r.ideas.map((i) => { const k = take(t, i, topic), known = i.kind !== 'own' || topic === 'places'; return i.state === 'open' ? (
          <section key={i.id} className="idea"><div className="incoming"><Avatar name={i.who} /><p>{i.note}</p></div>
            <div className="reason"><AgentMark size={20} /><div><b>{nameOf2(i)} {k.delta !== null && <Delta value={k.delta} />}</b> {k.text}{k.fits && <span className="good"> Still within budget.</span>}</div></div>
            <div className="row">{known && <button className="btn ghost" onClick={() => answerIdea(topic, i.id, false)}>{i.drop ? 'Keep it' : 'Not now'}</button>}<button className="btn grow" onClick={() => answerIdea(topic, i.id, known)}>{!known ? 'Okay' : i.drop ? 'Take it out' : i.kind === 'ride' || i.kind === 'stay' ? 'Switch to it' : 'Add it'}</button></div></section>
        ) : <p key={i.id} className={'idea-done ' + i.state}><Avatar name={i.who} /><span><b>{nameOf2(i)}</b> {i.state === 'added' ? i.drop ? 'is done' : 'is in the plan now' : `${i.drop ? 'was turned down' : 'left out'}, and Clara told ${i.who}`}</span></p> })}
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

/** A friend's side: look, say it's good, or explore everything and suggest a change. */
export function FriendReview({ me, topic }: { me: Member; topic: Topic }) {
  const t = useTrip()
  const [picking, setPicking] = useState(false)
  const r = t.reviews[topic] ?? { ok: [], ideas: [] }
  const ok = r.ok.includes(me.id), mine = r.ideas.filter((i) => i.who === me.name), others = r.ideas.filter((i) => i.who !== me.name)
  if (picking) return <Explore me={me} topic={topic} onClose={() => setPicking(false)} />
  return (
    <div className="screen">
      <div className="scroll">
        <p className="kicker live"><i /> Live</p>
        <h1>{TITLE[topic]}</h1>
        <p className="muted">Aarav asked you to check this before it's final.</p>
        <Summary t={t} topic={topic} />
        <div className="friend-agent"><AgentStrip state="done" text={`${rupees(costs(t).each)} each for the whole trip, so far`} /></div>
        {mine.map((i) => <p key={i.id} className={'idea-done ' + i.state}><Avatar name={me.name} /><span><b>{nameOf2(i)}</b> {i.state === 'open' ? 'sent to Aarav' : i.state === 'added' ? i.drop ? 'is done' : 'is in the plan now' : "didn't make it this time"}</span></p>)}
        {others.length > 0 && <section><h2>From your friends</h2>{others.map((i) => <p key={i.id} className={'idea-done ' + i.state}><Avatar name={i.who} /><span>{i.who} suggested <b>{ideaName(i)}</b>{i.state === 'added' ? '. Aarav said yes' : i.state === 'declined' ? '. Not this time' : ''}</span></p>)}</section>}
      </div>
      <div className="dock">
        <button className={'btn ' + (ok ? 'done' : '')} disabled={ok} onClick={() => looksGood(topic, me.id)}>{ok ? <><Check size={18} /> You said it looks good</> : 'Looks good to me'}</button>
        <button className="btn ghost" onClick={() => { exploring.add(me.id); setPicking(true) }}><Search size={17} /> Explore and suggest a change</button>
      </div>
    </div>
  )
}
