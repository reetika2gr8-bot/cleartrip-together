import { DATES, DESTS, EATS, PLACES, WISHES } from './data'
import { andList, active, costs, driveHours, findOptions, gapOf, rupees, swapStay, stayAnswers, swapTrain, toggleEat, togglePlace, isAir } from './engine'
import type { DateId, DestId, EatId, PlaceId, Proposal, Trip, Wish } from './types'

const WORDS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
const DATE = /\b(\d{1,2})(?:st|nd|rd|th)?(?:\s*(?:-|–|to)\s*\d{1,2}(?:st|nd|rd|th)?)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i
const WISH_WORDS: Record<Wish, RegExp> = { views: /sunrise|sunset|scenic|\bviews?\b/i, stars: /\bstars?\b|stargaz/i, trek: /\btrek|\bhik/i, falls: /waterfall/i, culture: /\blocal (?:places|culture)|temple/i }
const num = (s: string) => WORDS[s.toLowerCase()] ?? Number(s)

/** Both ends of a budget, each a multiple of STEP. */
export type Range = [from: number, to: number]
export const STEP = 5000
/** Moves any amounts someone typed onto the ₹5,000 steps. The top rounds up, so nothing they named is cut. */
export function toRange(from: number | null, to: number): Range {
  const top = Math.max(2 * STEP, Math.ceil(to / STEP) * STEP)
  return [Math.min(top - STEP, Math.max(STEP, Math.floor((from ?? STEP) / STEP) * STEP)), top]
}
export const rangeText = (from: number, to: number) => `${rupees(from)} to ${rupees(to)}`

/** What someone can set by tapping. null means not answered, 'any' means they said they don't know yet. */
export interface Basics { where: DestId[] | 'any' | null; date: DateId | null; people: number | null; limit: Range | 'any' | null; wishes: Wish[] | 'any' | null; extra: { food: string[]; been: DestId[] } | null }
export type Field = keyof Basics
export const EMPTY: Basics = { where: null, date: null, people: null, limit: null, wishes: null, extra: null }
export const anySet = (b: Basics) => Object.values(b).some((v) => v !== null)

export const names = (ids: DestId[]) => ids.map((d) => DESTS[d].name).join(' or ')

/** Puts the tapped answers into words, so tapping and typing are read in the same way. */
export function sentence(b: Basics) {
  const parts = [
    b.where === 'any' ? 'Not sure where yet' : b.where && names(b.where),
    b.date && DATES[b.date].label,
    b.people && `${b.people} people`,
    b.limit === 'any' ? 'no fixed budget' : b.limit && `${rangeText(...b.limit)} each`,
  ].filter(Boolean).join(', ')
  return [
    parts && parts[0].toUpperCase() + parts.slice(1),
    Array.isArray(b.wishes) && b.wishes.length > 0 && `We'd love ${andList(b.wishes.map((w) => WISHES[w].short))}`,
    b.extra?.food.length && `${andList(b.extra.food)} food`,
    b.extra?.been.length && `Some of us have been to ${andList(b.extra.been.map((d) => DESTS[d].name))}`,
  ].filter(Boolean).map((x) => x + '.').join(' ')
}

export interface Understood { /** Fewer people than this demo has a plan for. */ small: boolean; named: DestId[]; size: number | null; days: number | null; destination: string | null; origin: string | null; pace: 'relaxed' | 'packed'; wishes: Wish[]; food: string[]; been: DestId[]; /** The amounts as typed, before they move to ₹5,000 steps. */ from: number | null; limit: number | null; date: DateId | null; /** Dates the demo has no prices for. */ otherDate: string | null }

/** Rule-based reading of the first message. No language model is involved. */
export function understand(text: string): Understood {
  const t = text.replace(/[’]/g, "'")
  const size = t.match(/\b(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)\s+(?:of us|friends|people|travellers|travelers|persons)/i)
  const days = t.match(/\b(\d{1,2}|two|three|four|five|six|seven)[\s-]*days?/i)
  const from = t.match(/\bfrom\s+([A-Z][a-z]+)/)
  const limit = t.match(/(?:₹|rs\.?|inr|under|below|budget(?: of| is)?)\s*₹?\s*(\d[\d,]*)\s*(k)?/i)
  const span = t.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]{3,}|\d+\s*k)\s*(?:-|–|to)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]{3,}|\d+\s*k)/i)
  const money = (s: string) => Number(s.replace(/[^\d]/g, '')) * (/k/i.test(s) ? 1000 : 1)
  const when = t.match(DATE)
  const date = !when ? (/new year/i.test(t) ? 'ny' : null) : /jan/i.test(when[2]) && Number(when[1]) === 1 ? 'ny' : /jan/i.test(when[2]) && when[1] === '23' ? 'jan' : /feb/i.test(when[2]) && Number(when[1]) === 5 ? 'feb' : null
  const wishes = (Object.keys(WISH_WORDS) as Wish[]).filter((w) => WISH_WORDS[w].test(t))
  // "Been to Nongjrong" is about the past, so it doesn't count as asking to go there.
  const past = t.match(/\bbeen to ([^.!?]*)/i)
  const plans = past ? t.replace(past[0], '') : t
  const to = plans.match(/\bto\s+([A-Z][a-z]+)/)
  const inText = (x: string) => (Object.keys(DESTS) as DestId[]).filter((d) => x.toLowerCase().includes(d))
  return {
    small: (size !== null && num(size[1]) < 4) || /\b(solo|alone|just me|by myself|just the two|couple|my (?:wife|husband|partner|girlfriend|boyfriend))\b/i.test(t),
    named: inText(plans), been: past ? inText(past[1]) : [], wishes,
    food: [/\bveg(?:etarian)?\b/i.test(t) && 'Vegetarian', /\bjain\b/i.test(t) && 'Jain', /\bhalal\b/i.test(t) && 'Halal'].filter((x): x is string => !!x),
    size: size ? num(size[1]) : null, days: days ? num(days[1]) : null,
    destination: to ? to[1] : /aizawl/i.test(plans) ? 'Aizawl' : null, origin: from ? from[1] : /guwahati/i.test(t) ? 'Guwahati' : null,
    pace: /packed|as much as|cover everything|adventur/i.test(t) ? 'packed' : 'relaxed',
    from: span ? money(span[1]) : null,
    limit: span ? money(span[2]) : limit ? Number(limit[1].replace(/,/g, '')) * (limit[2] ? 1000 : 1) : null,
    date, otherDate: when && !date ? when[0] : null,
  }
}

const PHRASE = /(\bnew year(?: weekend)?\b|\b\d{1,2}(?:\s*[-–]\s*\d{1,2})? (?:January|February)\b|\b(?:\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)[\s-]+(?:of us|friends|people|travellers|travelers|persons|days?)\b|\b(?:to|from) (?:aizawl|nongjrong|haflong|guwahati)\b|\baizawl\b|\bnongjrong\b|\bhaflong\b|\bguwahati\b|\bsunrises?\b|\bsunsets?\b|\bstar\w*|\bwaterfalls?\b|\blocal places\b|\bveg(?:etarian)?\b|\bjain\b|\bhalal\b|\bnot long drives\b|\bbeen to [A-Z][a-z]+|\bscenic(?: places)?\b|\bfood\b|\btrek\w*|don't want to spend most of our trip travelling|without much driving|\bpacked\b|\bcover everything\b|\badventur\w*|(?:₹|\brs\.?)\s*\d[\d,]*k?\s*(?:to|-|–)\s*₹?\s*\d[\d,]*k?|(?:₹|\brs\.?|\bunder|\bbelow|\bbudget(?: of| is)?)\s*₹?\s*\d[\d,]*k?)/i

/** Splits a message into plain text and the parts the agent picked up. */
export const phrases = (text: string) => text.split(new RegExp(PHRASE, 'gi')).map((x, i) => ({ text: x, hit: i % 2 === 1 })).filter((x) => x.text)

export type Answer = { text: string; proposal?: Proposal; leave?: string; chips?: string[] }

/** Short requests against the current plan. Anything unmatched says so and offers what works. */
export function ask(t: Trip, raw: string): Answer {
  const q = raw.toLowerCase()
  const now = costs(t).each
  const place = (Object.keys(PLACES) as PlaceId[]).find((p) => q.includes(p) || q.includes(PLACES[p].name.toLowerCase().split(' ')[0]) || (p === 'stars' && /star/.test(q)) || (p === 'vantawng' && /fall/.test(q)))
  const eat = (Object.keys(EATS) as EatId[]).find((e) => q.replace(/\s/g, '').includes(EATS[e].name.toLowerCase().replace(' café', '').replace(/\s/g, '')))
  const person = active(t).find((m) => m.role !== 'coordinator' && q.includes(m.name.toLowerCase()))

  if (person && /(can't|cant|cannot|not coming|drop|left|leave|out|cancel)/.test(q)) return { text: `I'll work out what changes without ${person.name}.`, leave: person.id }

  if (eat && /(remove|skip|drop|without|don't|dont|no )/.test(q)) return t.eats.includes(eat) ? { text: `Here's the plan without ${EATS[eat].name}.`, proposal: toggleEat(t, eat) } : { text: `${EATS[eat].name} isn't in the plan.` }
  if (eat && /(add|include|eat|want|go to)/.test(q)) return t.eats.includes(eat) ? { text: `${EATS[eat].name} is already in the plan.` } : EATS[eat].near && !t.places.includes(EATS[eat].near) ? { text: `${EATS[eat].name} is at ${PLACES[EATS[eat].near].name}, which isn't in the plan.` } : { text: `Here's what adding ${EATS[eat].name} does.`, proposal: toggleEat(t, eat) }
  if (eat) return { text: EATS[eat].why }

  const amount = q.match(/(\d[\d,]*)\s*(k)?/)
  if (amount && /(under|below|within|max|limit|budget|less than|₹|rs)/.test(q)) {
    const target = Number(amount[1].replace(/,/g, '')) * (amount[2] ? 1000 : 1)
    if (now <= target) return { text: `You're already there. The plan is ${rupees(now)} each.` }
    const { within, closest } = findOptions(t, target)
    if (within[0]) return { text: `This gets you to ${rupees(within[0].after)} each.`, proposal: { ...within[0], reason: `The smallest change that comes in under ${rupees(target)}.`, feedText: 'made the plan cheaper' } }
    return { text: `I can't reach ${rupees(target)} without breaking the trip. The lowest I can get is ${rupees(closest.after)}, which is ${rupees(closest.after - target)} more.`, proposal: { ...closest, reason: `The lowest cost I can find. It is still ${rupees(closest.after - target)} above ${rupees(target)}.`, feedText: 'made the plan cheaper' } }
  }
  if (/cheap|save|less money|expensive|cost less/.test(q)) {
    const { within } = findOptions(t, now - 1)
    if (within[0]) return { text: `The smallest change that saves money brings it to ${rupees(within[0].after)} each.`, proposal: { ...within[0], reason: 'The smallest change that costs less.', feedText: 'made the plan cheaper' } }
    return { text: "Everything left to cut is locked. Unlock something and I'll try again." }
  }
  if (place && /(remove|skip|drop|without|don't|dont|no )/.test(q)) return t.places.includes(place) ? { text: `Here's the plan without ${PLACES[place].name}.`, proposal: togglePlace(t, place) } : { text: `${PLACES[place].name} isn't in the plan.` }
  if (place && /(add|include|visit|want|go to)/.test(q)) return t.places.includes(place) ? { text: `${PLACES[place].name} is already in the plan.` } : { text: `Here's what adding ${PLACES[place].name} does.`, proposal: togglePlace(t, place) }
  if (place) return { text: `${PLACES[place].why}${PLACES[place].watch ? ` ${PLACES[place].watch}.` : ''}` }
  if (/sleeper/.test(q)) return t.train === 'sleeper' ? { text: 'You are already in Sleeper.' } : { text: "Here's the plan in Sleeper class.", proposal: swapTrain(t, 'sleeper') }
  if (/fly|flight|plane/.test(q)) return isAir(t.train) ? { text: 'You are already flying.' } : { text: 'Flying is faster but costs a lot more, and you get less time there.', proposal: swapTrain(t, 'alliance') }
  if (/train/.test(q) && isAir(t.train)) return { text: "Here's the plan by night train.", proposal: swapTrain(t, 'ac3') }
  if (/hotel|stay|homestay|room/.test(q) && /check|confirm|call|ask|sure|really/.test(q)) return { text: `I asked ${stayAnswers(t, t.stay).length} things. ${stayAnswers(t, t.stay).map((x) => `${x.q} ${x.a}.`).slice(0, 2).join(' ')} Tap the stay's status to see the rest.` }
  if (/hotel|stay|homestay|room/.test(q)) return { text: "Here's the other stay I'd consider.", proposal: swapStay(t, t.stay === 'hillcrest' ? 'tlangview' : 'hillcrest') }
  if (/relax|slow|less driv|less travel/.test(q)) {
    const south = t.places.filter((p) => PLACES[p].side === 'south' && !t.locks.includes(p))
    if (south.length) return { text: `Skipping ${PLACES[south[south.length - 1]].name} saves the most driving.`, proposal: togglePlace(t, south[south.length - 1]) }
    return { text: `It's already an easy pace, with about ${driveHours(t)} hours of driving across three days.` }
  }
  if (/why/.test(q)) return { text: `I picked this because you wanted views without long drives. It has about ${driveHours(t)} hours of driving, and ${gapOf(t) ? `it's ${rupees(gapOf(t))} over your budget.` : "it's within your budget."}` }
  return { text: "I didn't catch that. In this demo I can change cost, places, the stay, the train or who's coming.", chips: ['Make it cheaper', 'Skip Reiek', 'Add Hmuifang', 'Show another stay'] }
}
