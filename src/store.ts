import { useSyncExternalStore } from 'react'
import { EATS, EXTRAS, PLACES, STARTER, STAYS, TRAINS } from './engine/data'
import { active, costs, fitRooms, merge, nameOf, newTrip, planFor, stayStatus, suggest, toggle } from './engine/engine'
import { understand } from './engine/intent'
import type { EatId, Idea, Member, PlaceId, Proposal, Review, StayId, Topic, TrainId, Trip } from './engine/types'

// One trip record shared by every phone on the page and every tab in this browser.
// The storage event keeps tabs in step. There is no server.
const KEY = 'group-trip-v7'

function load(): Trip {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Trip
  } catch { /* private mode or damaged data: start fresh */ }
  return newTrip()
}

let trip = load()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const timers = new Set<number>()
/** Friends whose phone somebody is using right now. Nobody answers for them. */
export const exploring = new Set<string>()

export function setTrip(fn: (t: Trip) => Trip) {
  trip = fn(trip)
  try { localStorage.setItem(KEY, JSON.stringify(trip)) } catch { /* still works in memory */ }
  emit()
}
export const getTrip = () => trip
export const useTrip = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, getTrip)

window.addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue) { trip = JSON.parse(e.newValue); emit() }
})

export function later(ms: number, fn: () => void) {
  const id = window.setTimeout(() => { timers.delete(id); fn() }, ms)
  timers.add(id)
}

export function resetDemo() {
  timers.forEach((id) => clearTimeout(id))
  timers.clear()
  exploring.clear()
  setTrip(() => newTrip())
}

export const AGENT = 'Clara'
const nextId = (t: Trip) => (t.feed[0]?.id ?? 0) + 1
export const log = (t: Trip, who: string, text: string, pieces: string[] = [], delta?: number): Trip => ({
  ...t, feed: [{ id: nextId(t), who, text, pieces, delta, version: t.version }, ...t.feed],
})
/** For work that could finish on two open tabs: the feed keeps one entry. */
export const agentLog = (text: string) => setTrip((t) => (t.feed.some((f) => f.who === AGENT && f.text === text) ? t : log(t, AGENT, text)))
export const patchMember = (t: Trip, id: string, p: Partial<Member>): Trip => ({ ...t, members: t.members.map((m) => (m.id === id ? { ...m, ...p } : m)) })

/** Save an accepted change as a new version. Earlier confirmations no longer count. */
export function commit(p: Proposal, who: string) {
  setTrip((t) => {
    const next = merge(t, p)
    // Ask the property again when the rooms changed, or when it has never answered.
    const status = stayStatus(t, next.stay).check
    const rechecking = next.stay !== t.stay ? status === 'listed' : status === 'confirmed' && JSON.stringify(next.rooms) !== JSON.stringify(t.rooms)
    return log({ ...next, rechecking, version: t.version + 1, askedToConfirm: false }, who, p.feedText, p.changed.map((c) => c.key), costs(next).each - costs(t).each)
  })
  if (trip.rechecking) finishRoomCheck()
}

function finishRoomCheck() {
  later(2600, () => setTrip((t) => (t.rechecking ? log({ ...t, rechecking: false, stayOk: [...new Set([...t.stayOk, t.stay])] }, STAYS[t.stay].name, 'confirmed the rooms') : t)))
}

/** Friends get the link. From here on they can see everything that changes. */
export const shareTrip = () => setTrip((t) => (t.shared ? t : log({ ...t, shared: true }, 'Aarav', 'shared the trip')))

export const confirmPlan = (id: string) =>
  setTrip((t) => {
    const m = t.members.find((x) => x.id === id)
    if (!m || m.status === 'left' || m.approvedVersion >= t.version) return t
    return log(patchMember(t, id, { approvedVersion: t.version, seenVersion: t.version }), m.name, "is in")
  })

export function askToConfirm() {
  setTrip((t) => log({ ...t, askedToConfirm: true, shared: true }, 'Aarav', 'asked everyone to confirm'))
  simulateConfirmations()
}

function simulateConfirmations() {
  const v = trip.version
  active(trip).filter((m) => m.role !== 'coordinator' && m.approvedVersion < v)
    .sort((a, b) => Number(a.id === 'zoya') - Number(b.id === 'zoya'))
    .forEach((m, i) => later(800 + i * 700 + (m.id === 'zoya' ? 2200 : 0), () => { if (trip.version === v) confirmPlan(m.id) }))
}

// ---------- Friends' reviews ----------

/** Sends one part of the plan to the group. Going back without changing anything keeps their replies. */
export function askFriends(topic: Topic) {
  const again = trip.reviews[topic] !== undefined
  setTrip((t) => ({ ...(again ? t : log({ ...t, shared: true, reviews: { ...t.reviews, [topic]: { ok: [], ideas: [] } } }, 'Aarav', `asked everyone to check the ${topicName(t, topic)}`)), stage: `ask-${topic}` }))
  if (!again) simulateReview(topic)
}
export const topicName = (t: Trip, topic: Topic) => (topic === 'places' ? 'itinerary' : topic === 'stay' ? 'hotel' : TRAINS[t.train].trip.toLowerCase())

const editReview = (t: Trip, topic: Topic, fn: (r: Review) => Review): Trip =>
  ({ ...t, reviews: { ...t.reviews, [topic]: fn(t.reviews[topic] ?? { ok: [], ideas: [] }) } })
const heard = (t: Trip, topic: Topic, id: string) => { const r = t.reviews[topic], m = t.members.find((x) => x.id === id); return !r || r.ok.includes(id) || r.ideas.some((i) => i.who === m?.name) }

export const looksGood = (topic: Topic, id: string) => setTrip((t) => {
  const m = t.members.find((x) => x.id === id)
  if (!m || t.reviews[topic]?.ok.includes(id)) return t
  return log(editReview(t, topic, (r) => ({ ...r, ok: [...r.ok, id] })), m.name, `is happy with the ${topicName(t, topic)}`)
})

export const suggestIdea = (topic: Topic, idea: Omit<Idea, 'id' | 'state'>) => setTrip((t) =>
  t.reviews[topic]?.ideas.some((i) => i.item === idea.item && i.state === 'open') ? t
    : log(editReview(t, topic, (r) => ({ ...r, ideas: [...r.ideas, { ...idea, id: r.ideas.length + 1, state: 'open' }] })), idea.who, `suggested ${ideaName(idea)}`))

const itemName = (i: Pick<Idea, 'kind' | 'item'>) => i.kind === 'own' ? EXTRAS[i.item]?.name ?? i.item : i.kind === 'ride' ? `${TRAINS[i.item as TrainId].trip.toLowerCase()}, ${TRAINS[i.item as TrainId].name}` : i.kind === 'stay' ? STAYS[i.item as StayId].name : nameOf(i.item as PlaceId | EatId)

export const ideaTitle = itemName
export const stopName = (id: string) => (id in PLACES || id in EATS ? nameOf(id as PlaceId) : EXTRAS[id]?.name ?? id)
export const ideaName = (i: Pick<Idea, 'kind' | 'item' | 'drop'>) => (i.drop ? 'taking out ' : '') + itemName(i)

type Change = Pick<Idea, 'who' | 'kind' | 'item' | 'group' | 'drop'>
/** The trip as it would be with a friend's idea in it. */
export function withIdea(t: Trip, i: Change): Trip {
  if (i.kind === 'ride') { const train = i.item as TrainId; return { ...t, train, rides: [...new Set([...t.rides, train])] } }
  if (i.kind === 'stay') { const stay = i.item as StayId; return { ...t, stay, stays: [...new Set([...t.stays, stay])], rooms: fitRooms(stay, active(t).length) ?? t.rooms } }
  if (i.kind === 'own') {
    const rest = (t.own ?? []).filter((o) => o.id !== i.item), x = EXTRAS[i.item]
    return { ...t, own: i.drop ? rest : [...rest, { id: i.item, name: x?.name ?? i.item, by: i.who, group: x?.group ?? i.group ?? 'see', cost: x?.cost ?? 0 }] }
  }
  const id = i.item as PlaceId | EatId, on = id in PLACES ? t.places.includes(id as PlaceId) : t.eats.includes(id as EatId)
  return on === !i.drop ? t : toggle(t, id)
}

/** A heart on one stop, so Aarav can see what must stay. */
export const loveStop = (item: string, who: string) => setTrip((t) => editReview(t, 'places', (r) => { const has = r.loves?.[item] ?? []; return { ...r, loves: { ...r.loves, [item]: has.includes(who) ? has.filter((w) => w !== who) : [...has, who] } } }))

/** The planner's own changes go straight in. Friends have not seen this version yet. */
export const addForPlanner = (i: Change) => setTrip((t) => log({ ...withIdea(t, i), reviews: { ...t.reviews, places: undefined } }, i.who, `${i.drop ? 'removed' : 'added'} ${itemName(i)}`, [i.item]))
/** Takes out a stop that somebody added, from any screen. */
export const dropOwn = (id: string) => setTrip((t) => { const o = t.own?.find((x) => x.id === id); return o ? log({ ...withIdea(t, { who: 'Aarav', kind: 'own', item: id, drop: true }), reviews: { ...t.reviews, places: undefined }, version: t.stage === 'plan' ? t.version + 1 : t.version }, 'Aarav', `removed ${o.name}`) : t })

export const answerIdea = (topic: Topic, id: number, yes: boolean) => setTrip((t) => {
  const i = t.reviews[topic]?.ideas.find((x) => x.id === id)
  if (!i) return t
  const next = editReview(yes ? withIdea(t, i) : t, topic, (r) => ({ ...r, ideas: r.ideas.map((x) => (x.id === id ? { ...x, state: yes ? 'added' : 'declined' } : x)) }))
  return log(next, 'Aarav', yes ? `said yes to ${i.who}'s idea, ${ideaName(i)}` : `kept the plan without ${ideaName(i)}`, yes ? [i.item] : [], yes ? costs(next).each - costs(t).each : undefined)
})

/** One friend has an idea, the others are happy. Zoya answers last, so there is time to answer on her phone. */
function simulateReview(topic: Topic, zoyaWaits = 9000) {
  const idea = ((): Pick<Idea, 'who' | 'kind' | 'item' | 'note'> | null => {
    if (topic === 'places') return !trip.eats.includes('cafe1964') ? { who: 'Meera', kind: 'eat', item: 'cafe1964', note: 'Can we stop at 1964 Café? I want that city view with a coffee.' } : null
    if (topic === 'travel') return trip.train !== 'sleeper' ? { who: 'Kabir', kind: 'ride', item: 'sleeper', note: 'Sleeper is a lot cheaper. Should we take that?' } : null
    return trip.stay !== 'tlangview' ? { who: 'Meera', kind: 'stay', item: 'tlangview', note: 'Could we stay in town, closer to the cafés?' } : null
  })()
  const wait = active(trip).filter((m) => m.role !== 'coordinator' && !heard(trip, topic, m.id)).sort((a, b) => Number(a.id === 'zoya') - Number(b.id === 'zoya'))
  wait.forEach((m, i) => later(1500 + i * 1300 + (m.id === 'zoya' ? zoyaWaits : 0), () => {
    if (heard(trip, topic, m.id) || exploring.has(m.id)) return
    if (idea?.who === m.name) suggestIdea(topic, idea)
    else looksGood(topic, m.id)
  }))
}

/** For people trying the demo: starts from the example trip with the itinerary already out for review. Zoya gets a minute to answer. */
export function startAtReview() {
  resetDemo()
  const u = understand(STARTER)
  setTrip((x) => {
    const y: Trip = { ...x, prompt: STARTER, chatStep: 'understood', wants: { where: ['aizawl'], sure: ['Who', 'When', 'From'] }, date: u.date ?? 'ny', budgetFrom: u.from ?? 5000, budget: 15000, wishes: u.wishes, food: u.food, been: u.been, destination: 'aizawl' }
    return log({ ...planFor({ ...y, ...suggest(y) }), shared: true, stage: 'ask-places', reviews: { places: { ok: [], ideas: [] } } }, 'Aarav', 'asked everyone to check the itinerary')
  })
  simulateReview('places', 60000)
}

// Sample replies run on timers, so pick them up again after a reload.
if (trip.askedToConfirm && trip.stage === 'review') simulateConfirmations()
if (trip.rechecking) finishRoomCheck()
if (trip.stage.startsWith('ask-')) simulateReview(trip.stage.slice(4) as Topic)
