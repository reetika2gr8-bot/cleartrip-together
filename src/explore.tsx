import { useState } from 'react'
import { ArrowLeft, Check, ChevronRight, MapPin, Plane, Plus, Search, TrainFront, Utensils, X } from 'lucide-react'
import { AgentMark } from './agent'
import { EATS, EXTRAS, NIGHTS, PLACES, STAYS, STORIES, TRAINS, type Story } from './engine/data'
import { active, costs, fitRooms, isAir, nightFor, rupees, stayStatus } from './engine/engine'
import type { EatId, Idea, Member, OwnStop, PlaceId, StayId, Topic, TrainId, Trip } from './engine/types'
import { Ticket } from './decide'
import { addForPlanner, exploring, suggestIdea, useTrip, withIdea } from './store'
import { Delta, Photo, Sheet, StoryLine, Thumb, photoOf } from './ui'

/** Anything that can be found by exploring, whatever it is. */
interface Find {
  kind: Idea['kind']; item: string; name: string; meta: string; why: string; group: string; watch?: string
  stories?: Story[]; on: boolean
  /** Has to come with another place, such as the restaurant at Reiek. */
  needs?: string
  /** Typed in by a person, so nothing about it has been checked. */
  own?: boolean
}

const TITLE: Record<Topic, string> = { places: 'Explore Aizawl', travel: 'Explore trains and flights', stay: 'Explore hotels' }
const HINT: Record<Topic, string> = { places: 'Search a place, café or food', travel: 'Search trains and flights', stay: 'Search a hotel or an area' }
const GROUPS: Record<Topic, string[]> = { places: ['All', 'Places', 'Food', 'In the plan'], travel: ['All', 'Trains', 'Flights'], stay: ['All', 'In town', 'On the ridge'] }

function findsFor(t: Trip, topic: Topic): Find[] {
  const n = active(t).length
  if (topic === 'travel') return (Object.keys(TRAINS) as TrainId[]).map((k) => ({ kind: 'ride', item: k, name: `${TRAINS[k].trip}, ${TRAINS[k].name}`, meta: `${rupees(TRAINS[k].fare)} each, both ways`, why: `${TRAINS[k].note}.`, group: isAir(k) ? 'Flights' : 'Trains', on: t.train === k }))
  if (topic === 'stay') return (Object.keys(STAYS) as StayId[]).filter((k) => STAYS[k].bookable).map((k) => ({
    kind: 'stay', item: k, name: STAYS[k].name, meta: `${STAYS[k].area} · ${rupees(nightFor(t, k, fitRooms(k, n) ?? t.rooms) / n)} a night each`, why: `${STAYS[k].perks.join(', ')}.`, group: k === 'hillcrest' ? 'On the ridge' : 'In town', on: t.stay === k,
    watch: stayStatus(t, k).check === 'confirmed' ? undefined : "They haven't confirmed the rooms yet",
  }))
  const own = t.own ?? []
  return [
    ...(Object.keys(PLACES) as PlaceId[]).map((k): Find => ({ kind: 'place', item: k, name: PLACES[k].name, meta: `${PLACES[k].distance} · ${PLACES[k].visit}`, why: PLACES[k].why, watch: PLACES[k].watch, stories: STORIES[k], group: 'Places', on: t.places.includes(k) })),
    ...(Object.keys(EATS) as EatId[]).map((k): Find => { const e = EATS[k]; return { kind: 'eat', item: k, name: e.name, meta: `${e.what} · about ${rupees(e.cost)} each`, why: e.why, watch: e.watch, stories: e.stories, group: 'Food', on: t.eats.includes(k), needs: e.near && !t.places.includes(e.near) ? PLACES[e.near].name : undefined } }),
    ...Object.entries(EXTRAS).map(([k, e]): Find => ({ kind: 'own', item: k, name: e.name, meta: e.what, why: e.why, watch: e.watch, stories: e.stories, group: e.group === 'eat' ? 'Food' : 'Places', on: own.some((o) => o.id === k) })),
    ...own.filter((o) => !EXTRAS[o.id]).map((o): Find => ({ kind: 'own', item: o.id, name: o.name, meta: `Added by ${o.by}`, why: '', group: o.group === 'eat' ? 'Food' : 'Places', on: true, own: true })),
  ]
}

const Icon = ({ f }: { f: Find }) => photoOf(f.item) ? <Thumb name={f.item} />
  : <span className="row-icon">{f.kind === 'ride' ? isAir(f.item as TrainId) ? <Plane size={21} /> : <TrainFront size={21} /> : f.group === 'Food' ? <Utensils size={20} /> : <MapPin size={21} />}</span>

/** Sends what someone chose, and says what happened to it. */
function submit(me: Member, topic: Topic, f: Find, note: string) {
  const idea = { who: me.name, kind: f.kind, item: f.item, group: (f.group === 'Food' ? 'eat' : 'see') as OwnStop['group'], drop: f.on || undefined }
  if (me.role === 'coordinator') { addForPlanner(idea); return `${f.name} ${f.on ? 'taken out' : 'added'}` }
  suggestIdea(topic, { ...idea, note: note.trim() || (f.on ? `Can we skip ${f.name}?` : topic === 'places' ? `Can we add ${f.name}?` : `Could we take ${f.name} instead?`) })
  return `${f.name} sent to Aarav`
}

/** The details of one thing in the plan, opened from outside the explore screen. */
export function FindSheet({ me, topic, item, onClose }: { me: Member; topic: Topic; item: string; onClose: () => void }) {
  const t = useTrip(), f = findsFor(t, topic).find((x) => x.item === item)
  const sent = !!t.reviews[topic]?.ideas.some((i) => i.item === item && i.state === 'open')
  return f ? <Detail f={f} t={t} topic={topic} planner={false} sent={sent} onClose={onClose} onSend={(x, note) => { exploring.add(me.id); submit(me, topic, x, note); onClose() }} /> : null
}

/** Search and browse everything, then suggest it. The planner uses the same screen and adds straight away. */
export function Explore({ me, topic, onClose }: { me: Member; topic: Topic; onClose: () => void }) {
  const t = useTrip()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('All')
  const [open, setOpen] = useState<Find | null>(null)
  const [last, setLast] = useState('')
  const planner = me.role === 'coordinator'
  const ideas = t.reviews[topic]?.ideas ?? []
  const waiting = (f: Find) => ideas.find((i) => i.item === f.item && i.state === 'open')
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const all = findsFor(t, topic)
  const shown = all.filter((f) => (group === 'All' || (group === 'In the plan' ? f.on : f.group === group)) && words.every((w) => [f.name, f.meta, f.why, f.group, ...(f.stories ?? []).map((s) => s.text)].join(' ').toLowerCase().includes(w)))
    .sort((a, b) => Number(a.on) - Number(b.on))
  const named = q.trim().replace(/^./, (c) => c.toUpperCase()), known = all.some((f) => f.name.toLowerCase() === q.trim().toLowerCase())
  const own = (): Find => ({ kind: 'own', item: named, name: named, meta: '', why: '', group: group === 'Food' ? 'Food' : 'Places', on: false, own: true })
  const send = (f: Find, note: string) => { setLast(submit(me, topic, f, note)); setOpen(null); setQ('') }
  return (
    <div className="screen explore">
      <header className="top"><button className="icon-btn" aria-label="Back" onClick={onClose}><ArrowLeft size={22} /></button><div className="grow"><h1>{TITLE[topic]}</h1></div></header>
      <div className="explore-find">
        <label className="search-box"><Search size={20} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={HINT[topic]} aria-label={HINT[topic]} />{q && <button type="button" className="icon-btn small" aria-label="Clear search" onClick={() => setQ('')}><X size={17} /></button>}</label>
        <div className="chips" role="group" aria-label="Show">{GROUPS[topic].map((g) => <button key={g} className={'chip ' + (g === group ? 'on' : '')} aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>)}</div>
      </div>
      <div className="scroll">
        {last && <p className="sent good" role="status"><Check size={17} /> {last}</p>}
        {shown.length > 0 && <ul className="finds">{shown.map((f) => <li key={f.kind + f.item}><button onClick={() => setOpen(f)}><Icon f={f} /><span className="grow"><b>{f.name}</b><small>{f.meta}</small></span>
          <span className="find-state">{waiting(f) ? 'Suggested' : f.on ? <span className="good">In the plan</span> : null}</span><ChevronRight size={18} /></button></li>)}</ul>}
        {named && !shown.length && <p className="muted">Nothing called “{named}” here.</p>}
        {named && !known ? <button className="own-add" onClick={() => setOpen(own())}><Plus size={20} /><span><b>{topic === 'places' ? 'Add' : 'Suggest'} “{named}”</b><small>{topic === 'places' ? "It's your trip too. Add anything you like" : 'Aarav will see your idea'}</small></span></button>
          : !named && <p className="hint center">Can't find something? Type its name to {topic === 'places' ? 'add' : 'suggest'} it yourself.</p>}
        {topic === 'places' && shown.some((f) => f.group === 'Places') && <p className="hint center">Place pictures are AI images, except Solomon's Temple.</p>}
      </div>
      <div className="dock"><button className="btn" onClick={onClose}>Done</button></div>
      {open && <Detail f={open} t={t} topic={topic} planner={planner} sent={!!waiting(open)} onClose={() => setOpen(null)} onSend={send} />}
    </div>
  )
}

function Detail({ f, t, topic, planner, sent, onClose, onSend }: { f: Find; t: Trip; topic: Topic; planner: boolean; sent: boolean; onClose: () => void; onSend: (f: Find, note: string) => void }) {
  const [note, setNote] = useState('')
  const [group, setGroup] = useState(f.group)
  const next = withIdea(t, { who: '', kind: f.kind, item: f.item, group: group === 'Food' ? 'eat' : 'see', drop: f.on || undefined })
  const swap = topic !== 'places', current = swap && f.on
  const label = planner ? (f.on ? 'Take it out' : 'Add to the trip') : f.on ? 'Ask to take it out' : swap ? 'Suggest this instead' : 'Suggest to Aarav'
  return (
    <Sheet title={f.name} onClose={onClose} footer={current ? <button className="btn" onClick={onClose}>Close</button> : <button className="btn" disabled={sent || !!f.needs} onClick={() => onSend({ ...f, group }, note)}>{sent ? 'Already suggested' : label}</button>}>
      {photoOf(f.item) && <Photo name={f.item} />}
      {f.meta && <p className="muted">{f.meta}</p>}
      {f.why && <div className="reason"><AgentMark size={20} /><div>{f.why}</div></div>}
      {f.kind === 'ride' && <Ticket id={f.item as TrainId} date={t.date ?? 'ny'} />}
      {f.own && !f.on && <>
        {!swap && <div className="chips" role="group" aria-label="What is it?">{['Places', 'Food'].map((g) => <button key={g} className={'chip ' + (g === group ? 'on' : '')} aria-pressed={g === group} onClick={() => setGroup(g)}>{g === 'Food' ? 'Somewhere to eat' : 'Somewhere to go'}</button>)}</div>}
        <p className="watch">Clara hasn't checked this one, so its price and hours aren't known.</p></>}
      {f.watch && <p className="watch">{f.watch}</p>}
      {f.stories?.map((s) => <StoryLine key={s.url + s.text} s={s} />)}
      {f.needs ? <p className="watch">It's at {f.needs}, so add {f.needs} first.</p>
        : current ? <p className="good">This is in the plan now.</p>
        : !f.own && f.kind !== 'own' && <p className="row spread"><span>{f.on ? 'Without it, the trip is' : 'What it does to the trip'}</span><Delta value={costs(next).each - costs(t).each} /></p>}
      {f.kind === 'own' && EXTRAS[f.item] && <p className="hint">{EXTRAS[f.item].cost ? `About ${rupees(EXTRAS[f.item].cost)} each. This is a sample price.` : "I couldn't find an entry price."}</p>}
      {f.kind === 'stay' && <p className="hint">Sample hotel and price, for {NIGHTS} nights.</p>}
      {!planner && !current && !sent && !f.needs && <label className="find-note">Add a note for Aarav, if you like<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why you'd love this" /></label>}
    </Sheet>
  )
}
