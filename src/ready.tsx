import { useState } from 'react'
import { ArrowLeft, Check, ChevronRight } from 'lucide-react'
import { AgentMark } from './agent'
import { ChatBox } from './chat'
import { STAYS, TRAINS } from './engine/data'
import { active, fitRooms, isAir } from './engine/engine'
import type { StayId, TrainId, Trip } from './engine/types'
import { setTrip, useTrip } from './store'
import { Avatar } from './ui'

/** What someone can ask for before Clara looks, and the option it leads to. */
interface Want<T> { id: string; label: string; words: RegExp; item: T }
export const RIDE_WANTS: Want<TrainId>[] = [
  { id: 'fast', label: 'The fastest way there', words: /fast|quick|short|fly|flight|plane/i, item: 'alliance' },
  { id: 'cheap', label: 'The cheapest way there', words: /cheap|low|save|less|budget|sleeper/i, item: 'sleeper' },
  { id: 'sleep', label: 'Sleep on the way, with AC', words: /sleep|night|comfort|\bac\b|train/i, item: 'ac3' },
]
export const STAY_WANTS: Want<StayId>[] = [
  { id: 'view', label: 'Wake up to a view', words: /view|ridge|sunrise|star|quiet|hill|cheap/i, item: 'hillcrest' },
  { id: 'town', label: 'Close to restaurants', words: /town|cent|caf|restaurant|shop|walk|food/i, item: 'tlangview' },
  { id: 'warm', label: 'Warm rooms on cold nights', words: /warm|heat|cold/i, item: 'skyline' },
]

const ASKS = {
  travel: { wants: RIDE_WANTS, back: 'ask-places', review: 'places', question: 'Shall we look at flights and trains now?', button: 'Find flights and trains', hint: 'Try “cheapest flight”', done: 1 },
  stay: { wants: STAY_WANTS, back: 'ask-travel', review: 'travel', question: 'Shall we move on to your hotel?', button: 'Find hotels', hint: 'Try “close to cafés”', done: 2 },
} as const

/** A pause between two parts of the trip: what is settled, what comes next, and what to look for. */
export function Ready({ next }: { next: 'travel' | 'stay' }) {
  const t = useTrip()
  const [text, setText] = useState('')
  const [lost, setLost] = useState(false)
  const a = ASKS[next], r = t.reviews[a.review] ?? { ok: [], ideas: [] }
  const friends = active(t).slice(1), replied = friends.filter((m) => r.ok.includes(m.id) || r.ideas.some((i) => i.who === m.name))
  const all = replied.length === friends.length
  const ride = isAir(t.train) ? 'flight' : 'train'
  const go = (want?: string) => setTrip((x): Trip => {
    const y = { ...x, stage: next, seek: { ...x.seek, [next]: want } }
    const train = next === 'travel' && RIDE_WANTS.find((w) => w.id === want)?.item, stay = next === 'stay' && STAY_WANTS.find((w) => w.id === want)?.item
    // Friends have only seen the option they were asked about.
    if (train) return { ...y, train, rides: [...new Set([train, ...x.rides])], reviews: { ...x.reviews, travel: x.train === train ? x.reviews.travel : undefined } }
    if (stay) return { ...y, stay, stays: [...new Set([stay, ...x.stays])], rooms: fitRooms(stay, active(x).length) ?? x.rooms, reviews: { ...x.reviews, stay: x.stay === stay ? x.reviews.stay : undefined } }
    return y
  })
  const say = (words: string) => {
    const found = /\b(no|not|don't|dont|without)\b/i.test(words) ? undefined : a.wants.find((w) => w.words.test(words))
    if (found) go(found.id)
    else setLost(true)
  }
  return (
    <div className="screen ready">
      <header><button className="icon-btn" aria-label="Back" onClick={() => setTrip((x) => ({ ...x, stage: a.back }))}><ArrowLeft size={22} /></button></header>
      <div className="scroll">
        <span className="ai-pill"><AgentMark size={22} /><b>Clara</b></span>
        <h1>{next === 'stay' ? `Your ${ride} is settled too` : all ? 'Your friends have reviewed the itinerary' : 'Your itinerary is settled'}</h1>
        <p className="ready-ask">{a.question}</p>
        <div className="ready-friends"><span className="faces">{friends.map((m, i) => <span key={m.id} style={{ animationDelay: `${0.25 + i * 0.09}s` }}><Avatar name={m.name} dim={!replied.includes(m)} />{replied.includes(m) && <i><Check size={10} strokeWidth={4} /></i>}</span>)}</span>
          <p className={all ? 'good' : 'muted'}>{all ? `All ${friends.length} friends have replied` : `${replied.length} of ${friends.length} friends have replied`}</p></div>
        <ol className="ready-steps" aria-label="Your trip so far">{['Itinerary', 'Travel', 'Hotel'].map((x, i) => <li key={x} className={i < a.done ? 'done' : i === a.done ? 'now' : ''} aria-current={i === a.done ? 'step' : undefined}><i>{i < a.done && <Check size={13} strokeWidth={3.500} />}</i>{x}</li>)}</ol>
        <section className="ready-wants"><h2>I am looking for</h2>{a.wants.map((w) => <button key={w.id} onClick={() => go(w.id)}>{w.label}<ChevronRight size={17} /></button>)}</section>
        {lost && <p className="ready-lost" role="alert">I can only look for these three in this demo. Tap one, or see everything.</p>}
      </div>
      <div className="dock ai">
        <ChatBox value={text} onChange={(x) => { setText(x); setLost(false) }} onSend={say} placeholder={a.hint} label="Say what you are looking for" />
        <button className="btn" onClick={() => go()}>{a.button}</button>
      </div>
    </div>
  )
}

/** What Clara leads with once someone has said what matters to them. */
export const wantedRide = (t: Trip) => RIDE_WANTS.find((w) => w.id === t.seek?.travel)?.item ?? 'ac3'
export const wantedStay = (t: Trip) => STAY_WANTS.find((w) => w.id === t.seek?.stay)?.item ?? 'hillcrest'
export const rideLine = (id: TrainId) => id === 'alliance' ? `I'd take ${TRAINS.alliance.name}` : id === 'sleeper' ? "I'd take Sleeper class" : "I'd take the night train"
export const stayLine = (id: StayId) => `I'd pick ${STAYS[id].name}`
