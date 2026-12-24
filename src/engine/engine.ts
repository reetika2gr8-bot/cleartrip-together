import { CARS, DATES, DAYS, DESTS, MEALS_PER_DAY, NIGHTS, NAMES, PERMIT, PLACES, STAYS, TRAINS, WISHES } from './data'
import type { CarId, CostLine, DestId, DiffRow, Member, PlaceId, Proposal, StayId, TrainId, Trip, Wish } from './types'

export const rupees = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')

export const active = (t: Trip) => t.members.filter((m) => m.status === 'in')

export function makeMembers(n: number): Member[] {
  return NAMES.slice(0, n).map((name, i) => ({
    id: name.toLowerCase(), name, role: i === 0 ? 'coordinator' : 'viewer', asksToHelp: false,
    responded: i === 0, freeDates: ['jan', 'feb'], limit: null, food: 'No preference', wishes: i === 0 ? ['views', 'stars'] : [], been: [],
    status: 'in', approvedVersion: 0, seenVersion: 0,
  }))
}

export function newTrip(size = 6): Trip {
  return {
    version: 1, stage: 'home', chatStep: 'empty', prompt: '', wants: { where: [], date: null, sure: [] }, destination: null, pace: 'relaxed', date: null,
    members: makeMembers(size),
    shortlist: ['sunrise', 'reiek', 'durtlang', 'stars', 'temple', 'hmuifang', 'vantawng'],
    places: [], planName: '', stay: 'hillcrest', rooms: fitRooms('hillcrest', size)!, car: fitCar(size),
    train: 'ac3', buffer: 1000, locks: [], soldOut: [], stayOk: [], dropoutDone: false,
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
  [r.triples && `${r.triples} triple${r.triples > 1 ? 's' : ''}`, r.doubles && `${r.doubles} double${r.doubles > 1 ? 's' : ''}`].filter(Boolean).join(', ')

export function costs(t: Trip): { lines: CostLine[]; total: number; each: number; bookable: number } {
  const n = active(t).length
  const s = STAYS[t.stay]
  const entry = t.places.reduce((a, p) => a + PLACES[p].fee, 0)
  const carExtra = t.places.reduce((a, p) => a + PLACES[p].carExtra, 0)
  const lines: CostLine[] = [
    { key: 'train', label: `${TRAINS[t.train].trip}, both ways`, detail: `${TRAINS[t.train].name}, ${rupees(TRAINS[t.train].fare)} each`, total: TRAINS[t.train].fare * n, shared: false, bookable: true },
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
  if (t.rechecking) return `${STAYS[t.stay].name} is checking the rooms`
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

export function itinerary(t: Trip): { day: string; title: string; main?: boolean; slots: Slot[] }[] {
  const has = (p: PlaceId) => t.places.includes(p)
  const d = DATES[t.date ?? 'feb'].days
  const south = has('hmuifang') || has('vantawng')
  const sundayIsLast = (t.date ?? 'feb') === 'feb'
  const at = (p: PlaceId, time: string, note?: string): Slot[] => (has(p) ? [{ time, text: PLACES[p].name, place: p, note }] : [])
  const reiek = (time: string, note = 'One hour each way from Aizawl') => at('reiek', time, note)
  const fly = t.train === 'flight'
  const mid: Slot[] = [
    ...at('sunrise', '5:30 am'),
    ...(south ? [...at('hmuifang', '8:00 am', 'On the way south'), ...at('vantawng', '12:00 pm', 'Long drive back after this')] : reiek('9:30 am')),
    // Flying in skips Friday's free afternoon, and the temple holds services on Sunday.
    ...(fly && !south ? at('temple', '3:00 pm') : []),
    { time: south ? '6:30 pm' : fly && has('temple') ? '4:30 pm' : '4:00 pm', text: south ? 'Back at the stay' : 'Rest at the stay', note: south ? 'After about 7 hours of driving' : undefined },
  ]
  const middle = { day: d[2], main: true, title: south ? 'The long day south' : has('reiek') ? 'Reiek day' : 'Open day', slots: mid }
  const sunday = sundayIsLast ? 'Most shops close on Sunday, so pack food on Saturday' : undefined
  if (fly)
    return [
      {
        day: d[1], title: 'Fly in', slots: [
          { time: '12:20 pm', text: 'Flight from Guwahati', note: 'IndiGo, direct' }, { time: '1:30 pm', text: 'Land at Lengpui', note: 'Get Inner Line Permits at the airport. Carry ID' },
          { time: '3:30 pm', text: 'Check in' }, ...at('durtlang', '4:30 pm', 'In time for sunset'), ...at('stars', '7:30 pm'),
        ],
      },
      middle,
      {
        day: d[3], title: 'Fly home', slots: [
          ...(south ? [...reiek('8:00 am', "Too tight before the flight. I'd drop one stop"), ...at('temple', '10:30 am', 'Services are on, so only from outside')] : [{ time: '8:30 am', text: 'Slow breakfast at the stay', note: sunday }]),
          { time: '11:00 am', text: 'Leave for Lengpui' }, { time: '2:10 pm', text: 'Flight to Guwahati', note: 'Sample time' },
        ],
      },
    ]
  return [
    { day: d[0], title: 'Night train', slots: [{ time: '7:00 pm', text: 'Train from Guwahati', note: '15609, overnight' }] },
    {
      day: d[1], title: 'Arrive slowly', slots: [
        { time: '8:30 am', text: 'Reach Sairang', note: 'Get Inner Line Permits at the station counter. Carry ID' },
        { time: '11:00 am', text: 'Check in and rest' }, ...at('temple', '2:30 pm'), ...at('durtlang', '4:30 pm', 'In time for sunset'), ...at('stars', '7:30 pm'),
      ],
    },
    middle,
    {
      day: d[3], title: 'Easy last day', slots: [
        ...(south ? reiek('8:30 am') : []),
        { time: south ? '1:30 pm' : '10:00 am', text: 'Slow time at the stay', note: sunday },
        { time: '4:00 pm', text: 'Leave for Sairang' }, { time: '7:00 pm', text: 'Train to Guwahati', note: '15610, overnight' },
      ],
    },
    { day: d[4], title: 'Home', slots: [{ time: '8:30 am', text: 'Reach Guwahati' }] },
  ]
}

// ---------- What friends asked for ----------

const EASY_HOURS = 8
export const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

export function wishMet(t: Trip, w: Wish): boolean {
  const has = (p: PlaceId) => t.places.includes(p)
  switch (w) {
    case 'views': return has('sunrise') || has('durtlang')
    case 'stars': return has('stars')
    case 'trek': return has('reiek')
    case 'falls': return has('vantawng')
    case 'culture': return has('temple')
    case 'rest': return driveHours(t) <= EASY_HOURS
  }
}
export const askedFor = (t: Trip, w: Wish) => active(t).filter((m) => m.wishes.includes(w)).map((m) => m.name)
/** One row for each thing somebody asked for, with who asked and whether this plan has it. */
export const wishRows = (t: Trip) => (Object.keys(WISHES) as Wish[]).map((w) => ({ wish: w, who: askedFor(t, w), met: wishMet(t, w) })).filter((r) => r.who.length)
export const askers = (t: Trip) => active(t).filter((m) => m.wishes.length)
/** People who get at least one of the things they asked for. */
export const gotSomething = (t: Trip) => askers(t).filter((m) => m.wishes.some((w) => wishMet(t, w)))
/** Wishes that were in the plan before a change and are gone after it. */
export const lostWishes = (a: Trip, b: Trip) => wishRows(b).filter((r) => !r.met && wishMet(a, r.wish))

/** Easy days and the waterfall can't both happen, so say who wants which and how to settle it. */
export function tasteClash(t: Trip, easy: Trip) {
  const rest = askedFor(t, 'rest'), falls = askedFor(t, 'falls')
  if (!rest.length || !falls.length) return null
  const leftOut = active(t).filter((m) => m.wishes.includes('falls') && !m.wishes.some((w) => w !== 'falls' && wishMet(easy, w))).map((m) => m.name)
  const stillGet = active(t).filter((m) => m.wishes.includes('falls') && !leftOut.includes(m.name))
    .map((m) => ({ name: m.name, gets: andList(m.wishes.filter((w) => w !== 'falls' && wishMet(easy, w)).map((w) => WISHES[w].short)) }))
  return { rest, falls, leftOut, stillGet }
}

/** How well a destination suits this group. Someone having been there counts most. */
export function destFit(t: Trip, id: DestId) {
  const d = DESTS[id]
  const been = active(t).filter((m) => m.been.includes(id)).map((m) => m.name)
  const rows = wishRows(t).map((r) => ({ ...r, met: d.offers.includes(r.wish) }))
  const people = askers(t).filter((m) => m.wishes.some((w) => d.offers.includes(w))).length
  const each = d.each ?? costs(planFor(t, 'Scenic Escape')).each
  return { been, rows, people, of: askers(t).length, each, over: Math.max(0, each - lowestLimit(t)), score: rows.reduce((a, r) => a + (r.met ? r.who.length : 0), 0) - been.length * 2 }
}

// ---------- The stay's answers ----------

export type Reply = 'yes' | 'part' | 'none'
export const stayStatus = (t: Trip, id: StayId): { check: 'confirmed' | 'listed' | 'unable'; text: string } => {
  const s = STAYS[id]
  if (s.check === 'listed' && t.stayOk.includes(id)) return { check: 'confirmed', text: 'Property confirmed' }
  return { check: s.check, text: s.checkText }
}

/** What the agent asks a property for this group, and what came back. Every answer is sample data. */
export function stayAnswers(t: Trip, id: StayId): { q: string; a: string; reply: Reply }[] {
  const s = STAYS[id], n = active(t).length, ok = stayStatus(t, id).check === 'confirmed'
  const rooms = (id === t.stay ? t.rooms : fitRooms(id, n)) ?? t.rooms
  const d = DATES[t.date ?? 'feb'].days
  const nights = `${d[1].split(' ')[1]} and ${d[2].slice(4)}`
  const night = rupees(rooms.doubles * s.double + rooms.triples * s.triple)
  const foods = [...new Set(active(t).map((m) => m.food).filter((f) => f !== 'No preference'))]
  const food = foods.length ? foods.map((f) => `${f} dinner for ${andList(active(t).filter((m) => m.food === f).map((m) => m.name))}?`).join(' ') : 'Dinner at the stay?'
  if (id === 'lodge') return [{ q: `Rooms for ${n} on ${nights}?`, a: 'Called twice, nobody picked up', reply: 'none' }, { q: 'Can it be booked here?', a: 'No, only at the lodge itself', reply: 'none' }]
  if (id === 'tlangview') return [
    { q: `Rooms for ${n} on ${nights}?`, a: ok ? `Yes, ${roomText(rooms)}` : 'Shown as free, no reply yet', reply: ok ? 'yes' : 'part' },
    { q: 'Is the price right?', a: `${night} a night for all of you${ok ? '' : ', from the listing'}`, reply: ok ? 'yes' : 'part' },
    { q: food, a: 'Has a restaurant. The menu is not confirmed', reply: 'part' },
    { q: 'Hot water before sunrise?', a: 'No answer yet', reply: 'none' },
  ]
  return [
    { q: `Rooms for ${n} on ${nights}?`, a: `Yes, ${roomText(rooms)}`, reply: 'yes' },
    { q: 'Is the price right?', a: `Yes, ${night} a night for all of you`, reply: 'yes' },
    { q: food, a: 'Yes, if you order by 4 pm', reply: 'yes' },
    { q: 'Hot water before sunrise?', a: 'Only from 6 am, just after sunrise', reply: 'part' },
    { q: 'Can bags stay after checkout?', a: 'Yes, until 4 pm. Rooms by 11 am', reply: 'yes' },
    { q: 'A photo of the rooms, taken today?', a: 'Asked, not sent yet', reply: 'none' },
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
  row('train', 'Travel', TRAINS[a.train].name, TRAINS[b.train].name, b.train === 'flight' ? 'Both flights' : 'Both night trains')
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
  const trains: TrainId[] = locked('train') || t.booking.train === 'held' ? [t.train] : [...new Set<TrainId>([t.train, 'ac3', 'sleeper'])]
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
          const pain = (stay !== t.stay ? 4 : 0) + (train !== t.train ? (t.train === 'flight' && train === 'sleeper' ? 7 : 6) : 0) + drop.length * 5 + (buffer !== t.buffer ? 8 : 0)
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
  const fly = train === 'flight'
  const p = propose(t, { train }, fly ? 'Fly instead' : `Travel in ${TRAINS[train].name}`, `${TRAINS[train].note}.`, fly ? 'changed the train to a flight' : `changed the travel to ${TRAINS[train].name}`)
  if (t.locks.includes('train')) p.blockedByLock = 'the travel'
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
