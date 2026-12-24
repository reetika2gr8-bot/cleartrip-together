import { CARS, DATES, DAYS, DESTS, EATS, MEALS_PER_DAY, NIGHTS, NAMES, PEAK, PERMIT, PLACES, STAYS, TRAINS } from './data'
import type { CarId, CostLine, DestId, DiffRow, EatId, Member, OwnStop, PlaceId, Proposal, StayId, TrainId, Trip, Wish } from './types'

export const rupees = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')

export const active = (t: Trip) => t.members.filter((m) => m.status === 'in')

export function makeMembers(n: number): Member[] {
  return NAMES.slice(0, n).map((name, i) => ({
    id: name.toLowerCase(), name, role: i === 0 ? 'coordinator' : 'viewer', asksToHelp: false,
    status: 'in', approvedVersion: 0, seenVersion: 0,
  }))
}

export function newTrip(size = 6): Trip {
  return {
    version: 1, stage: 'home', chatStep: 'empty', prompt: '', wants: { where: [], sure: [] }, budget: null, budgetFrom: 5000, wishes: [], food: [], been: [], shared: false, destination: null, pace: 'relaxed', date: null,
    members: makeMembers(size),
    places: ['sunrise', 'reiek', 'durtlang', 'stars', 'temple'], eats: ['mizodiner', 'gunners', 'onlyplace'], rides: ['ac3', 'alliance'], stays: ['hillcrest', 'tlangview'], reviews: {}, thought: {},
    planName: '', stay: 'hillcrest', rooms: fitRooms('hillcrest', size)!, car: fitCar(size),
    train: 'ac3', buffer: 1000, locks: [], soldOut: [], stayOk: [], dropoutDone: false,
    booking: { train: 'none', stay: 'none' }, askedToConfirm: false, rechecking: false, feed: [],
  }
}

export const isAir = (id: TrainId) => id === 'flight' || id === 'alliance'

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

/** New Year weekend costs more for the stay, the car and entry. */
export const rates = (t: Trip) => ((t.date ?? 'ny') === 'ny' ? PEAK : { stay: 1, car: 1, entry: 1 })
/** What a room mix costs for one night, for everyone. */
export const nightFor = (t: Trip, stay: StayId, rooms: Trip['rooms']) => (rooms.doubles * STAYS[stay].double + rooms.triples * STAYS[stay].triple) * rates(t).stay

export function costs(t: Trip): { lines: CostLine[]; total: number; each: number; bookable: number } {
  const n = active(t).length
  const s = STAYS[t.stay]
  const entry = t.places.reduce((a, p) => a + PLACES[p].fee * rates(t).entry, 0)
  const carExtra = t.places.reduce((a, p) => a + PLACES[p].carExtra, 0)
  const lines: CostLine[] = [
    { key: 'train', label: `${TRAINS[t.train].trip}, both ways`, detail: `${TRAINS[t.train].name}, ${rupees(TRAINS[t.train].fare)} each`, total: TRAINS[t.train].fare * n, shared: false, bookable: true },
    { key: 'stay', label: 'Stay, 2 nights', detail: roomText(t.rooms), total: nightFor(t, t.stay, t.rooms) * NIGHTS, shared: true, bookable: s.bookable },
    { key: 'car', label: 'Car and driver, 3 days', detail: CARS[t.car].name, total: (CARS[t.car].perDay * DAYS + carExtra) * rates(t).car, shared: true, bookable: false },
    { key: 'meals', label: 'Meals', detail: `${rupees(MEALS_PER_DAY)} a day each`, total: MEALS_PER_DAY * DAYS * n, shared: false, bookable: false },
    ...(t.eats.length ? [{ key: 'eats', label: 'Restaurants you picked', detail: andList(t.eats.map((e) => EATS[e].name)), total: t.eats.reduce((a, e) => a + EATS[e].cost, 0) * n, shared: false, bookable: false }] : []),
    ...(t.own?.some((o) => o.cost) ? [{ key: 'own', label: 'Stops the group added', detail: andList(t.own.filter((o) => o.cost).map((o) => o.name)), total: t.own.reduce((a, o) => a + o.cost, 0) * n, shared: false, bookable: false }] : []),
    { key: 'entry', label: 'Permit and entry fees', detail: `${rupees(PERMIT + entry)} each`, total: (PERMIT + entry) * n, shared: false, bookable: false },
    { key: 'buffer', label: 'Buffer for surprises', detail: `${rupees(t.buffer)} each, unspent money stays yours`, total: t.buffer * n, shared: false, bookable: false },
  ]
  const total = lines.reduce((a, l) => a + l.total, 0)
  return { lines, total, each: Math.ceil(total / n), bookable: lines.filter((l) => l.bookable).reduce((a, l) => a + l.total, 0) }
}

/** Rupees per person above the budget, 0 when there is none. */
export const gapOf = (t: Trip) => Math.max(0, costs(t).each - (t.budget ?? Infinity))
/** True when no version of the plan fits the budget, however much is cut. */
export const outOfReach = (t: Trip) => gapOf(t) > 0 && !findOptions(t).within.length
export const driveHours = (t: Trip) => Math.round(((120 + t.places.reduce((a, p) => a + PLACES[p].driveMins, 0)) / 60) * 2) / 2
export const fits = (t: Trip) => {
  const n = active(t).length
  return t.rooms.doubles * 2 + t.rooms.triples * 3 >= n && CARS[t.car].seats >= n
}
export const allConfirmed = (t: Trip) => active(t).every((m) => m.role === 'coordinator' || m.approvedVersion >= t.version)

export function readyToBook(t: Trip): string | null {
  if (gapOf(t) > 0) return `The plan is ${rupees(gapOf(t))} over your budget`
  if (!fits(t)) return 'The rooms or car are too small for the group'
  if (t.soldOut.includes(t.stay)) return 'The stay has sold out'
  if (!STAYS[t.stay].bookable) return `${STAYS[t.stay].name} can't be booked on Cleartrip`
  if (t.rechecking) return `${STAYS[t.stay].name} is checking the rooms`
  if (!allConfirmed(t)) return 'Waiting for friends to confirm this version'
  return null
}

/** Sizes rooms and car, because the group size may have changed since the trip was created. */
export const planFor = (t: Trip): Trip => ({ ...t, planName: 'Aizawl plan', ...refit(t) })

/** What Clara starts from. A waterfall takes the whole of day two, so it replaces Reiek there. */
export function suggest(t: Trip): { places: PlaceId[]; eats: EatId[] } {
  const falls = t.wishes.includes('falls') && !t.wishes.includes('trek')
  return falls ? { places: ['sunrise', 'durtlang', 'stars', 'temple', 'vantawng'], eats: ['mizodiner', 'onlyplace', 'cafe1964'] }
    : { places: ['sunrise', 'reiek', 'durtlang', 'stars', 'temple'], eats: ['mizodiner', 'gunners', 'onlyplace'] }
}

/** Adds or removes a place or restaurant. Food at a place goes when the place does. */
export function toggle(t: Trip, id: PlaceId | EatId): Trip {
  if (id in EATS) { const e = id as EatId; return { ...t, eats: (Object.keys(EATS) as EatId[]).filter((x) => (x === e ? !t.eats.includes(e) : t.eats.includes(x))) } }
  const p = id as PlaceId, off = t.places.includes(p)
  return { ...t, places: (Object.keys(PLACES) as PlaceId[]).filter((x) => (x === p ? !off : t.places.includes(x))), eats: off ? t.eats.filter((e) => EATS[e].near !== p) : t.eats }
}
export const nameOf = (id: PlaceId | EatId) => (id in EATS ? EATS[id as EatId] : PLACES[id as PlaceId]).name

// ---------- Itinerary ----------

export interface Slot { time: string; text: string; place?: PlaceId; eat?: EatId; own?: string; note?: string }
interface Day { day: string; title: string; main?: boolean; slots: Slot[] }

/** Which day each restaurant falls on, 1 to 3, and when. Sunday only suits the café that opens. */
function mealTime(t: Trip, e: EatId): [day: number, time: string] {
  const feb = t.date !== 'jan', fly = isAir(t.train), south = t.places.some((p) => PLACES[p].side === 'south')
  switch (e) {
    case 'mizodiner': return [1, '6:30 pm']
    case 'gunners': return south ? [3, fly ? '9:45 am' : '11:00 am'] : [2, '12:45 pm']
    case 'onlyplace': return feb ? [3, fly ? '9:30 am' : '12:30 pm'] : [2, south ? '7:30 pm' : '5:30 pm']
    case 'cafe1964': return !fly ? [1, '3:45 pm'] : !feb ? [1, '8:30 pm'] : [2, south ? '8:30 pm' : '5:30 pm']
    case 'redpepper': return feb ? [2, '7:30 pm'] : fly ? [1, '8:45 pm'] : [3, '12:30 pm']
  }
}
const minutes = (time: string) => { const [, h, m, half] = time.match(/(\d+):(\d+) (am|pm)/)!; return (Number(h) % 12 + (half === 'pm' ? 12 : 0)) * 60 + Number(m) }

export function itinerary(t: Trip): Day[] {
  const days = stops(t), names = DATES[t.date ?? 'ny'].days
  for (const e of t.eats) {
    const [n, time] = mealTime(t, e), day = days.find((d) => d.day === names[n])!
    day.slots = [...day.slots, { time, text: EATS[e].name, eat: e, note: n === 1 && (t.date ?? 'ny') === 'ny' ? `${EATS[e].what}. Call first, it's New Year's Day` : EATS[e].what }].sort((a, b) => minutes(a.time) - minutes(b.time))
  }
  // Stops people added go into the first gap of at least an hour, on the day that suits them.
  for (const o of t.own ?? []) {
    const gaps = GAPS[isAir(t.train) ? 'air' : 'rail'][o.group].filter(([n]) => n !== 2 || !t.places.some((p) => PLACES[p].side === 'south'))
    const free = ([n, time]: [number, string]) => days.find((d) => d.day === names[n])!.slots.every((s) => Math.abs(minutes(s.time) - minutes(time)) >= 60)
    const [n, time] = gaps.find(free) ?? gaps[0], day = days.find((d) => d.day === names[n])!
    day.slots = [...day.slots, { time, text: o.name, own: o.id, note: `${o.by}'s pick. Check it's open` }].sort((a, b) => minutes(a.time) - minutes(b.time))
  }
  return days
}

const GAPS: Record<'air' | 'rail', Record<OwnStop['group'], [day: number, time: string][]>> = {
  rail: { see: [[1, '12:30 pm'], [2, '5:15 pm'], [3, '2:00 pm'], [3, '11:15 am'], [1, '5:30 pm']], eat: [[2, '6:30 pm'], [1, '12:45 pm'], [3, '1:45 pm'], [2, '7:45 pm'], [1, '8:45 pm']] },
  air: { see: [[2, '5:45 pm'], [1, '5:30 pm'], [3, '10:45 am'], [3, '7:15 am']], eat: [[2, '6:45 pm'], [1, '5:30 pm'], [3, '11:00 am'], [2, '8:15 pm']] },
}

function stops(t: Trip): Day[] {
  const has = (p: PlaceId) => t.places.includes(p)
  const d = DATES[t.date ?? 'ny'].days
  const south = has('hmuifang') || has('vantawng')
  const sundayIsLast = t.date !== 'jan', ny = (t.date ?? 'ny') === 'ny', dusk = ny ? '4:00 pm' : '4:30 pm'
  const at = (p: PlaceId, time: string, note?: string): Slot[] => (has(p) ? [{ time, text: PLACES[p].name, place: p, note }] : [])
  const reiek = (time: string, note = 'One hour each way from Aizawl') => at('reiek', time, note)
  const fly = isAir(t.train)
  const mid: Slot[] = [
    ...at('sunrise', '5:30 am'),
    ...(south ? [...at('hmuifang', '8:00 am', 'On the way south'), ...at('vantawng', '12:00 pm', 'Long drive back after this')] : reiek('9:30 am')),
    // Flying in skips Friday's free afternoon, and the temple holds services on Sunday.
    ...(fly && !south ? at('temple', '3:00 pm') : []),
    { time: south ? '6:30 pm' : fly && has('temple') ? '4:30 pm' : '4:00 pm', text: south ? 'Back at the stay' : 'Rest at the stay', note: south ? 'After about 7 hours of driving' : undefined },
  ]
  const middle = { day: d[2], main: true, title: south ? 'The long day south' : has('reiek') ? 'Reiek day' : 'Open day', slots: mid }
  const sunday = sundayIsLast ? `Most shops close on Sunday${t.eats.includes('onlyplace') ? '' : ', so pack food on Saturday'}` : undefined
  if (fly)
    return [
      {
        day: d[1], title: 'Fly in', slots: [
          { time: TRAINS[t.train].times.split(' to ')[0], text: 'Flight from Guwahati', note: `${TRAINS[t.train].name}, direct` }, { time: TRAINS[t.train].times.split(' to ')[1], text: 'Land at Lengpui', note: 'Get Inner Line Permits at the airport. Carry ID' },
          { time: '3:30 pm', text: 'Check in' }, ...at('durtlang', dusk, 'In time for sunset'), ...at('stars', '7:30 pm'),
        ],
      },
      middle,
      {
        day: d[3], title: 'Fly home', slots: [
          ...(south ? [...reiek('8:00 am', "Too tight before the flight. I'd drop one stop"), ...at('temple', '10:30 am', 'Services are on, so only from outside')] : [{ time: '8:30 am', text: 'Slow breakfast at the stay', note: sunday }]),
          { time: '12:30 pm', text: 'Leave for Lengpui' }, { time: '3:20 pm', text: 'Flight to Guwahati', note: t.train === 'alliance' ? 'Alliance Air 9I 784' : 'Sample time' },
        ],
      },
    ]
  return [
    { day: d[0], title: 'Night train', slots: [{ time: '7:00 pm', text: 'Train from Guwahati', note: '15609, overnight' }] },
    {
      day: d[1], title: 'Arrive slowly', slots: [
        { time: '8:30 am', text: 'Reach Sairang', note: 'Get Inner Line Permits at the station counter. Carry ID' },
        { time: '11:00 am', text: 'Check in and rest' }, ...at('temple', '2:30 pm'), ...at('durtlang', dusk, 'In time for sunset'), ...at('stars', '7:30 pm'),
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

// ---------- What the coordinator asked for ----------

export const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

export function wishMet(t: Trip, w: Wish): boolean {
  const has = (p: PlaceId) => t.places.includes(p)
  switch (w) {
    case 'views': return has('sunrise') || has('durtlang')
    case 'stars': return has('stars')
    case 'trek': return has('reiek')
    case 'falls': return has('vantawng')
    case 'culture': return has('temple')
  }
}
/** One row for each thing asked for, with whether this plan has it. */
export const wishRows = (t: Trip) => t.wishes.map((w) => ({ wish: w, met: wishMet(t, w) }))
/** Wishes that were in the plan before a change and are gone after it. */
export const lostWishes = (a: Trip, b: Trip) => wishRows(b).filter((r) => !r.met && wishMet(a, r.wish))

/** How well a destination suits this group. Having been there already counts most. */
export function destFit(t: Trip, id: DestId) {
  const d = DESTS[id], been = t.been.includes(id)
  const rows = t.wishes.map((wish) => ({ wish, met: d.offers.includes(wish) }))
  const each = (t.date === 'ny' ? d.newYear : d.each) ?? costs(planFor({ ...t, ...suggest(t) })).each
  const over = Math.max(0, each - (t.budget ?? Infinity))
  return { been, rows, each, over, score: rows.filter((r) => r.met).length - (been ? 2 : 0) - (over ? 1 : 0) }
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
  const n = active(t).length, ok = stayStatus(t, id).check === 'confirmed'
  const rooms = (id === t.stay ? t.rooms : fitRooms(id, n)) ?? t.rooms
  const d = DATES[t.date ?? 'ny'].days
  const nights = `${d[1].split(' ')[1]} and ${d[2].slice(4)}`
  const night = rupees(nightFor(t, id, rooms))
  const food = t.food.length ? `${andList(t.food)} dinner?` : 'Dinner at the stay?'
  if (id === 'lodge') return [{ q: `Rooms for ${n} on ${nights}?`, a: 'Called twice, nobody picked up', reply: 'none' }, { q: 'Can it be booked here?', a: 'No, only at the lodge itself', reply: 'none' }]
  if (id === 'tlangview' || id === 'skyline') return [
    { q: `Rooms for ${n} on ${nights}?`, a: ok ? `Yes, ${roomText(rooms)}` : 'Shown as free, no reply yet', reply: ok ? 'yes' : 'part' },
    { q: 'Is the price right?', a: `${night} a night for all of you${ok ? '' : ', from the listing'}`, reply: ok ? 'yes' : 'part' },
    { q: food, a: id === 'skyline' ? 'No restaurant, but room service from outside' : 'Has a restaurant. The menu is not confirmed', reply: 'part' },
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

const placeNames = (ps: (PlaceId | EatId)[]) => ps.map(nameOf).join(', ')

export function diff(a: Trip, b: Trip): { changed: DiffRow[]; unchanged: string[] } {
  const changed: DiffRow[] = []
  const unchanged: string[] = []
  const row = (key: string, label: string, before: string, after: string, same: string) =>
    before === after ? unchanged.push(same) : changed.push({ key, label, before, after })
  row('people', 'Travellers', String(active(a).length), String(active(b).length), `All ${active(b).length} travellers`)
  row('stay', 'Stay', STAYS[a.stay].name, STAYS[b.stay].name, STAYS[b.stay].name)
  row('stay', 'Rooms', roomText(a.rooms), roomText(b.rooms), `Rooms: ${roomText(b.rooms)}`)
  row('car', 'Car', CARS[a.car].name, CARS[b.car].name, CARS[b.car].name)
  row('train', 'Travel', TRAINS[a.train].name, TRAINS[b.train].name, isAir(b.train) ? 'Both flights' : 'Both night trains')
  row('buffer', 'Buffer', `${rupees(a.buffer)} each`, `${rupees(b.buffer)} each`, `${rupees(b.buffer)} buffer each`)
  const all = (t: Trip) => [...t.places, ...t.eats]
  const gone = all(a).filter((p) => !all(b).includes(p))
  const added = all(b).filter((p) => !all(a).includes(p))
  if (gone.length) changed.push({ key: gone[0], label: 'Removed', before: placeNames(gone), after: 'Free time' })
  if (added.length) changed.push({ key: added[0], label: 'Added', before: 'Free time', after: placeNames(added) })
  if (!gone.length && !added.length) unchanged.push(`All ${b.places.length} places${b.eats.length ? ` and ${b.eats.length} food stops` : ''}`)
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
export function findOptions(t: Trip, target = t.budget ?? Infinity): { within: Proposal[]; closest: Proposal; tried: number } {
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
        // At most one restaurant goes, and never one that depends on a place still being there.
        for (const skip of [null, ...t.eats]) for (const buffer of t.buffer > 500 ? [t.buffer, 500] : [t.buffer]) {
          const places = t.places.filter((x) => !drop.includes(x))
          const patch = { ...base, train, buffer, places, eats: t.eats.filter((e) => e !== skip && (!EATS[e].near || places.includes(EATS[e].near))) }
          const pain = (stay !== t.stay ? 4 : 0) + (train !== t.train ? (train === 'sleeper' ? 7 : 6) : 0) + drop.length * 5 + (skip ? 3 : 0) + (buffer !== t.buffer ? 8 : 0)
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
  const goneEats = p.base.eats.filter((x) => !p.next.eats.includes(x)), newEats = p.next.eats.filter((x) => !p.base.eats.includes(x))
  const eats = (Object.keys(EATS) as EatId[]).filter((x) => (now.eats.includes(x) && !goneEats.includes(x)) || newEats.includes(x))
  const left = new Set(active(p.base).filter((m) => p.next.members.find((n) => n.id === m.id)?.status === 'left').map((m) => m.id))
  return { ...now, ...patch, places, eats, members: now.members.map((m) => (left.has(m.id) ? { ...m, status: 'left' as const } : m)) }
}

export const without = (t: Trip, id: string): Trip => ({ ...t, members: t.members.map((m) => (m.id === id ? { ...m, status: 'left' as const } : m)) })

export function swapStay(t: Trip, stay: StayId): Proposal {
  const p = propose(t, { stay, rooms: fitRooms(stay, active(t).length) ?? t.rooms }, `Move to ${STAYS[stay].name}`, STAYS[stay].checkText, `moved the stay to ${STAYS[stay].name}`)
  if (t.locks.includes('stay')) p.blockedByLock = 'the stay'
  return p
}

export function swapTrain(t: Trip, train: TrainId): Proposal {
  const fly = isAir(train)
  const p = propose(t, { train }, fly ? `Fly with ${TRAINS[train].name}` : `Travel in ${TRAINS[train].name}`, `${TRAINS[train].note}.`, fly ? 'changed the train to a flight' : `changed the travel to ${TRAINS[train].name}`)
  if (t.locks.includes('train')) p.blockedByLock = 'the travel'
  return p
}

export function togglePlace(t: Trip, id: PlaceId): Proposal {
  const on = t.places.includes(id)
  const { places, eats } = toggle(t, id)
  const p = propose(t, { places, eats }, `${on ? 'Remove' : 'Add'} ${PLACES[id].name}`, on ? 'The time becomes free. Nothing else moves unless it has to.' : [PLACES[id].why, PLACES[id].watch && `${PLACES[id].watch}.`].filter(Boolean).join(' '), `${on ? 'removed' : 'added'} ${PLACES[id].name}`)
  if (on && t.locks.includes(id)) p.blockedByLock = PLACES[id].name
  return p
}

export function toggleEat(t: Trip, id: EatId): Proposal {
  const on = t.eats.includes(id), e = EATS[id]
  return propose(t, { eats: toggle(t, id).eats }, `${on ? 'Remove' : 'Add'} ${e.name}`, on ? 'You can eat anywhere that day instead.' : [e.why, e.watch && `${e.watch}.`].filter(Boolean).join(' '), `${on ? 'removed' : 'added'} ${e.name}`)
}
