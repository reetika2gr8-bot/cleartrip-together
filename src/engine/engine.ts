import { CARS, DATES, DAYS, MEALS_PER_DAY, NIGHTS, NAMES, PERMIT, PLACES, STAYS, TRAINS } from './data'
import type { CarId, CostLine, DiffRow, Member, PlaceId, Proposal, StayId, TrainId, Trip } from './types'

export const rupees = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')

export const active = (t: Trip) => t.members.filter((m) => m.status === 'in')

export function makeMembers(n: number): Member[] {
  return NAMES.slice(0, n).map((name, i) => ({
    id: name.toLowerCase(), name, role: i === 0 ? 'coordinator' : 'viewer', asksToHelp: false,
    responded: i === 0, freeDates: ['jan', 'feb'], limit: null, food: 'No preference',
    status: 'in', approvedVersion: 0, seenVersion: 0,
  }))
}

export function newTrip(size = 6): Trip {
  return {
    version: 1, stage: 'home', chatStep: 'empty', prompt: '', pace: 'relaxed', date: null,
    members: makeMembers(size),
    shortlist: ['sunrise', 'reiek', 'durtlang', 'stars', 'temple', 'hmuifang', 'vantawng'],
    places: [], planName: '', stay: 'hillcrest', rooms: fitRooms('hillcrest', size)!, car: fitCar(size),
    train: 'ac3', buffer: 1000, locks: [], soldOut: [], dropoutDone: false,
    booking: { train: 'none', stay: 'none' }, askedToConfirm: false, rechecking: false, feed: [],
  }
}

/** Cheapest mix of rooms that sleeps everyone, or null if the property is too small. */
export function fitRooms(stay: StayId, n: number) {
  const s = STAYS[stay]
  let best: { doubles: number; triples: number } | null = null
  let bestCost = Infinity
  for (let t = 0; t <= s.triples; t++)
    for (let d = 0; d <= s.doubles; d++) {
      const c = d * s.double + t * s.triple
      if (d * 2 + t * 3 >= n && c < bestCost) { best = { doubles: d, triples: t }; bestCost = c }
    }
  return best
}

export function fitCar(n: number): CarId {
  return (Object.keys(CARS) as CarId[]).filter((c) => CARS[c].seats >= n).sort((a, b) => CARS[a].perDay - CARS[b].perDay)[0]
}

export const roomText = (r: Trip['rooms']) =>
  [r.triples && `${r.triples} triple`, r.doubles && `${r.doubles} double${r.doubles > 1 ? 's' : ''}`].filter(Boolean).join(', ')

export function costs(t: Trip): { lines: CostLine[]; total: number; each: number; bookable: number } {
  const n = active(t).length
  const s = STAYS[t.stay]
  const entry = t.places.reduce((a, p) => a + PLACES[p].fee, 0)
  const carExtra = t.places.reduce((a, p) => a + PLACES[p].carExtra, 0)
  const lines: CostLine[] = [
    { key: 'train', label: 'Train, both ways', detail: `${TRAINS[t.train].name}, ${rupees(TRAINS[t.train].fare)} each`, total: TRAINS[t.train].fare * n, shared: false, bookable: true },
    { key: 'stay', label: 'Stay, 2 nights', detail: roomText(t.rooms), total: (t.rooms.doubles * s.double + t.rooms.triples * s.triple) * NIGHTS, shared: true, bookable: s.bookable },
    { key: 'car', label: 'Car and driver, 3 days', detail: CARS[t.car].name, total: CARS[t.car].perDay * DAYS + carExtra, shared: true, bookable: false },
    { key: 'meals', label: 'Meals', detail: `${rupees(MEALS_PER_DAY)} a day each`, total: MEALS_PER_DAY * DAYS * n, shared: false, bookable: false },
    { key: 'entry', label: 'Permit and entry fees', detail: `${rupees(PERMIT + entry)} each`, total: (PERMIT + entry) * n, shared: false, bookable: false },
    { key: 'buffer', label: 'Buffer for surprises', detail: `${rupees(t.buffer)} each, unspent money stays yours`, total: t.buffer * n, shared: false, bookable: false },
  ]
  const total = lines.reduce((a, l) => a + l.total, 0)
  return { lines, total, each: Math.ceil(total / n), bookable: lines.filter((l) => l.bookable).reduce((a, l) => a + l.total, 0) }
}

export const lowestLimit = (t: Trip) => Math.min(...active(t).map((m) => m.limit ?? Infinity))
export const gapOf = (t: Trip) => Math.max(0, costs(t).each - lowestLimit(t))
export const overCount = (t: Trip) => active(t).filter((m) => m.limit !== null && m.limit < costs(t).each).length
export const driveHours = (t: Trip) => Math.round(((120 + t.places.reduce((a, p) => a + PLACES[p].driveMins, 0)) / 60) * 2) / 2
export const fits = (t: Trip) => {
  const n = active(t).length
  return t.rooms.doubles * 2 + t.rooms.triples * 3 >= n && CARS[t.car].seats >= n
}
export const allConfirmed = (t: Trip) => active(t).every((m) => m.role === 'coordinator' || m.approvedVersion >= t.version)

export function readyToBook(t: Trip): string | null {
  if (gapOf(t) > 0) return `The plan is ${rupees(gapOf(t))} over one traveller's limit`
  if (!fits(t)) return 'The rooms or car are too small for the group'
  if (t.soldOut.includes(t.stay)) return 'The stay has sold out'
  if (!STAYS[t.stay].bookable) return `${STAYS[t.stay].name} can't be booked on Cleartrip`
  if (t.rechecking) return `${STAYS[t.stay].name} is checking the new rooms`
  if (!allConfirmed(t)) return 'Waiting for friends to confirm this version'
  return null
}

export function planFor(t: Trip, name: 'Scenic Escape' | 'Explore More'): Trip {
  const places = t.shortlist.filter((p) => name === 'Explore More' || PLACES[p].side !== 'south')
  // The group size may have changed since the trip was created, so size rooms and car here.
  return { ...t, places, planName: name, ...refit(t) }
}

// ---------- Itinerary ----------

export interface Slot { time: string; text: string; place?: PlaceId; note?: string }

export function itinerary(t: Trip): { day: string; title: string; slots: Slot[] }[] {
  const has = (p: PlaceId) => t.places.includes(p)
  const d = DATES[t.date ?? 'feb'].days
  const south = has('hmuifang') || has('vantawng')
  const sundayIsLast = (t.date ?? 'feb') === 'feb'
  const at = (p: PlaceId, time: string, note?: string): Slot[] => (has(p) ? [{ time, text: PLACES[p].name, place: p, note }] : [])
  const reiek = (time: string) => at('reiek', time, 'One hour each way from Aizawl')
  const mid: Slot[] = [
    ...at('sunrise', '5:30 am'),
    ...(south ? [...at('hmuifang', '8:00 am', 'On the way south'), ...at('vantawng', '12:00 pm', 'Long drive back after this')] : reiek('9:30 am')),
    { time: south ? '6:30 pm' : '4:00 pm', text: south ? 'Back at the stay' : 'Rest at the stay', note: south ? 'After about 7 hours of driving' : undefined },
  ]
  return [
    { day: d[0], title: 'Night train', slots: [{ time: '7:00 pm', text: 'Train from Guwahati', note: '15609, overnight' }] },
    {
      day: d[1], title: 'Arrive slowly', slots: [
        { time: '8:30 am', text: 'Reach Sairang', note: 'Get Inner Line Permits at the station counter. Carry ID' },
        { time: '11:00 am', text: 'Check in and rest' }, ...at('temple', '2:30 pm'), ...at('durtlang', '4:30 pm', 'In time for sunset'), ...at('stars', '7:30 pm'),
      ],
    },
    { day: d[2], title: south ? 'The long day south' : has('reiek') ? 'Reiek day' : 'Open day', slots: mid },
    {
      day: d[3], title: 'Easy last day', slots: [
        ...(south ? reiek('8:30 am') : []),
        { time: south ? '1:30 pm' : '10:00 am', text: 'Slow time at the stay', note: sundayIsLast ? 'Most shops close on Sunday, so pack food on Saturday' : undefined },
        { time: '4:00 pm', text: 'Leave for Sairang' }, { time: '7:00 pm', text: 'Train to Guwahati', note: '15610, overnight' },
      ],
    },
    { day: d[4], title: 'Home', slots: [{ time: '8:30 am', text: 'Reach Guwahati' }] },
  ]
}

// ---------- Changes ----------

const placeNames = (ps: PlaceId[]) => ps.map((p) => PLACES[p].name).join(', ')

export function diff(a: Trip, b: Trip): { changed: DiffRow[]; unchanged: string[] } {
  const changed: DiffRow[] = []
  const unchanged: string[] = []
  const row = (key: string, label: string, before: string, after: string, same: string) =>
    before === after ? unchanged.push(same) : changed.push({ key, label, before, after })
  row('people', 'Travellers', String(active(a).length), String(active(b).length), `All ${active(b).length} travellers`)
  row('stay', 'Stay', STAYS[a.stay].name, STAYS[b.stay].name, STAYS[b.stay].name)
  row('stay', 'Rooms', roomText(a.rooms), roomText(b.rooms), `Rooms: ${roomText(b.rooms)}`)
  row('car', 'Car', CARS[a.car].name, CARS[b.car].name, CARS[b.car].name)
  row('train', 'Train', TRAINS[a.train].name, TRAINS[b.train].name, 'Both night trains')
  row('buffer', 'Buffer', `${rupees(a.buffer)} each`, `${rupees(b.buffer)} each`, `${rupees(b.buffer)} buffer each`)
  const gone = a.places.filter((p) => !b.places.includes(p))
  const added = b.places.filter((p) => !a.places.includes(p))
  if (gone.length) changed.push({ key: gone[0], label: 'Removed', before: placeNames(gone), after: 'Free time' })
  if (added.length) changed.push({ key: added[0], label: 'Added', before: 'Free time', after: placeNames(added) })
  if (!gone.length && !added.length) unchanged.push(`All ${b.places.length} places`)
  return { changed, unchanged }
}

export function propose(t: Trip, patch: Partial<Trip>, title: string, reason: string, feedText: string): Proposal {
  const next = { ...t, ...patch }
  return { base: t, next, title, reason, feedText, ...diff(t, next), before: costs(t).each, after: costs(next).each, gap: gapOf(next) }
}

/** Refit rooms and car to the group, leaving anything locked alone. */
function refit(t: Trip, stay: StayId = t.stay): Partial<Trip> | null {
  const n = active(t).length
  const rooms = t.locks.includes('stay') && stay === t.stay ? t.rooms : fitRooms(stay, n)
  if (!rooms) return null
  return { stay, rooms, car: t.locks.includes('car') ? t.car : fitCar(n) }
}

/**
 * Search every allowed combination for one inside `target`, preferring the least disruption,
 * then the lowest cost. Resizing rooms and car counts as no disruption: the stay, trains and
 * places stay as people agreed them.
 */
export function findOptions(t: Trip, target = lowestLimit(t)): { within: Proposal[]; closest: Proposal; tried: number } {
  const locked = (p: string) => (t.locks as string[]).includes(p)
  const stays = (Object.keys(STAYS) as StayId[]).filter((s) => !t.soldOut.includes(s) && STAYS[s].bookable && (s === t.stay || !locked('stay')))
  const trains: TrainId[] = locked('train') || t.booking.train === 'held' ? [t.train] : ['ac3', 'sleeper']
  const paid = t.places.filter((p) => PLACES[p].fee + PLACES[p].carExtra > 0 && !locked(p))
  const drops: PlaceId[][] = paid.reduce<PlaceId[][]>((sets, p) => [...sets, ...sets.map((s) => [...s, p])], [[]])
  const found: { p: Proposal; pain: number }[] = []
  for (const stay of stays) {
    const base = refit(t, stay)
    if (!base) continue
    for (const train of trains)
      for (const drop of drops)
        for (const buffer of t.buffer > 500 ? [t.buffer, 500] : [t.buffer]) {
          const patch = { ...base, train, buffer, places: t.places.filter((x) => !drop.includes(x)) }
          const pain = (stay !== t.stay ? 4 : 0) + (train !== t.train ? 6 : 0) + drop.length * 5 + (buffer !== t.buffer ? 8 : 0)
          found.push({ pain, p: propose(t, patch, '', '', '') })
        }
  }
  for (const f of found) {
    const c = f.p.changed.map((r) => (r.label === 'Removed' ? `skip ${r.before}` : r.label === 'Buffer' ? 'smaller buffer' : r.label === 'Rooms' ? r.after : r.after))
    f.p.title = c.length ? c.join(', ') : 'Keep the plan as it is'
    f.p.title = f.p.title[0].toUpperCase() + f.p.title.slice(1)
  }
  const ok = found.filter((f) => f.p.after <= target).sort((a, b) => a.pain - b.pain || a.p.after - b.p.after)
  const closest = [...found].sort((a, b) => a.p.after - b.p.after)[0].p
  return { within: ok.slice(0, 3).map((f) => f.p), closest, tried: found.length }
}

/** Apply only what a proposal changes to the latest trip, so edits made meanwhile survive. */
export function merge(now: Trip, p: Proposal): Trip {
  const keys = ['stay', 'rooms', 'car', 'train', 'buffer', 'stage', 'dropoutDone'] as const
  const patch: Partial<Trip> = Object.fromEntries(keys.filter((k) => JSON.stringify(p.base[k]) !== JSON.stringify(p.next[k])).map((k) => [k, p.next[k]]))
  const removed = p.base.places.filter((x) => !p.next.places.includes(x))
  const added = p.next.places.filter((x) => !p.base.places.includes(x))
  const places = (Object.keys(PLACES) as PlaceId[]).filter((x) => (now.places.includes(x) && !removed.includes(x)) || added.includes(x))
  const left = new Set(active(p.base).filter((m) => p.next.members.find((n) => n.id === m.id)?.status === 'left').map((m) => m.id))
  return { ...now, ...patch, places, members: now.members.map((m) => (left.has(m.id) ? { ...m, status: 'left' as const } : m)) }
}

export const without = (t: Trip, id: string): Trip => ({ ...t, members: t.members.map((m) => (m.id === id ? { ...m, status: 'left' as const } : m)) })

export function swapStay(t: Trip, stay: StayId): Proposal {
  const p = propose(t, { stay, rooms: fitRooms(stay, active(t).length) ?? t.rooms }, `Move to ${STAYS[stay].name}`, STAYS[stay].checkText, `moved the stay to ${STAYS[stay].name}`)
  if (t.locks.includes('stay')) p.blockedByLock = 'the stay'
  return p
}

export function swapTrain(t: Trip, train: TrainId): Proposal {
  const p = propose(t, { train }, `Travel in ${TRAINS[train].name}`, TRAINS[train].note, `changed the train to ${TRAINS[train].name}`)
  if (t.locks.includes('train')) p.blockedByLock = 'the train'
  return p
}

export function togglePlace(t: Trip, id: PlaceId): Proposal {
  const on = t.places.includes(id)
  const order = Object.keys(PLACES) as PlaceId[]
  const places = on ? t.places.filter((p) => p !== id) : order.filter((p) => t.places.includes(p) || p === id)
  const p = propose(t, { places }, `${on ? 'Remove' : 'Add'} ${PLACES[id].name}`, on ? 'The time becomes free. Nothing else moves unless it has to.' : [PLACES[id].why, PLACES[id].watch && `${PLACES[id].watch}.`].filter(Boolean).join(' '), `${on ? 'removed' : 'added'} ${PLACES[id].name}`)
  if (on && t.locks.includes(id)) p.blockedByLock = PLACES[id].name
  return p
}
