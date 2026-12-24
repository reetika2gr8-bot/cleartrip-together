import { describe, expect, it } from 'vitest'
import { active, destFit, itinerary, lostWishes, outOfReach, stayAnswers, stayStatus, wishMet, allConfirmed, costs, driveHours, findOptions, fits, gapOf, makeMembers, merge, newTrip, planFor, readyToBook, swapStay, suggest, swapTrain, toggle, togglePlace, without, isAir } from './engine'
import type { EatId, Trip } from './types'
import { ask, phrases, sentence, toRange, understand } from './intent'
import { EATS, STARTER } from './data'

const base = () => {
  const t = newTrip(6)
  t.date = 'feb'
  t.budget = 10000
  return planFor(t)
}
const south = (t: Trip): Trip => ({ ...t, places: [...t.places, 'hmuifang', 'vantawng'] })

describe('fixture from PROJECT_CONTEXT.md', () => {
  it('starts at ₹9,500 each, ₹57,000 in total', () => {
    expect(costs(base())).toMatchObject({ each: 9500, total: 57000 })
  })
  it('adding both southern stops breaks the limit by ₹600', () => {
    const t = south(base())
    expect(costs(t)).toMatchObject({ each: 10600, total: 63600 })
    expect(gapOf(t)).toBe(600)
    expect(driveHours(t)).toBeGreaterThan(driveHours(base()))
  })
  it('one person leaving costs everyone else more until it is repaired', () => {
    const left = without(base(), 'kabir')
    expect(costs(left)).toMatchObject({ each: 10300, total: 51500 })
    expect(gapOf(left)).toBe(300)
    const fix = findOptions(left).within[0]
    expect(costs(fix.next)).toMatchObject({ each: 9100, total: 45500 })
    expect(fits(fix.next)).toBe(true)
    expect(fix.next.stay).toBe('hillcrest')
    expect(fix.next.train).toBe('ac3')
    expect(fix.next.places).toEqual(left.places)
  })
})

describe('rules', () => {
  it('does not touch locked parts', () => {
    const left = { ...without(base(), 'kabir'), locks: ['stay' as const, 'car' as const, 'reiek' as const] }
    for (const p of findOptions(left).within) {
      expect(p.next.rooms).toEqual(left.rooms)
      expect(p.next.car).toBe(left.car)
      expect(p.next.places).toContain('reiek')
    }
    expect(swapStay(left, 'tlangview').blockedByLock).toBeTruthy()
  })
  it('recovers when the stay sells out, within the limit and with trains kept', () => {
    const five = findOptions(without(base(), 'kabir')).within[0].next
    const sold = { ...five, soldOut: ['hillcrest' as const], booking: { train: 'held' as const, stay: 'none' as const } }
    const fix = findOptions(sold).within[0]
    expect(fix.next.stay).toBe('tlangview')
    expect(fix.after).toBe(9820)
    expect(fix.next.train).toBe('ac3')
  })
  it('reports the closest option when nothing fits', () => {
    const { within, closest } = findOptions(base(), 5000)
    expect(within).toHaveLength(0)
    expect(closest.after).toBeGreaterThan(5000)
  })
  it('blocks booking until limits and confirmations are settled', () => {
    const t = base()
    expect(readyToBook(t)).toMatch(/Waiting/)
    t.members.forEach((m) => (m.approvedVersion = 1))
    expect(allConfirmed(t)).toBe(true)
    expect(readyToBook(t)).toBeNull()
    expect(readyToBook(south(t))).toMatch(/budget/)
  })
  it('totals always equal the sum of the lines, for every group size', () => {
    for (let n = 4; n <= 8; n++) {
      const t = planFor(south(newTrip(n)))
      expect(active(t)).toHaveLength(n)
      expect(fits(t)).toBe(true)
      expect(costs(t).total).toBe(costs(t).lines.reduce((a, l) => a + l.total, 0))
    }
  })
  it('resizes rooms and car when the group size is corrected before planning', () => {
    const t = planFor({ ...newTrip(6), date: 'feb', members: makeMembers(5) })
    expect(costs(t).each).toBe(9100)
  })
  it('keeps both changes when two people edit at once', () => {
    const t = base()
    const mine = togglePlace(t, 'reiek')
    const now = merge(t, swapTrain(t, 'sleeper'))
    const both = merge(now, mine)
    expect(both.train).toBe('sleeper')
    expect(both.places).not.toContain('reiek')
  })
  it('adding and removing a place returns to the same cost', () => {
    const t = base()
    expect(costs(togglePlace(togglePlace(t, 'hmuifang').next, 'hmuifang').next).each).toBe(9500)
  })
})

describe('understanding text', () => {
  it('reads the starter prompt', () => {
    expect(understand(STARTER)).toMatchObject({ size: 6, date: 'ny', from: 5000, limit: 10000, named: ['aizawl'], been: [], wishes: ['views', 'stars'], food: ['Vegetarian'], origin: 'Guwahati', pace: 'relaxed', small: false })
  })
  it('notices trips too small for the demo plan', () => {
    for (const x of ['a solo trip to Aizawl', 'two of us, 3 days', 'with my wife to Aizawl']) expect(understand(x).small).toBe(true)
    expect(understand(STARTER).small).toBe(false)
  })
  it('reads tapped answers the same way as typed ones', () => {
    const tapped = sentence({ where: ['aizawl', 'haflong'], date: 'feb', people: 5, limit: [5000, 15000], wishes: ['views', 'falls'], extra: { food: ['Vegetarian', 'Jain'], been: ['nongjrong'] } })
    expect(understand(tapped)).toMatchObject({ named: ['aizawl', 'haflong'], date: 'feb', size: 5, from: 5000, limit: 15000, small: false, wishes: ['views', 'falls'], food: ['Vegetarian', 'Jain'], been: ['nongjrong'] })
    expect(understand(sentence({ where: 'any', date: null, people: null, limit: 'any', wishes: 'any', extra: null }))).toMatchObject({ named: [], date: null, size: null, limit: null, destination: null })
  })
  it('does not take a past trip for a place to go', () => {
    expect(understand('eight of us, some have been to Haflong')).toMatchObject({ named: [], been: ['haflong'], destination: null })
  })
  it('says which dates it has no prices for', () => {
    expect(understand('Aizawl, 23-25 Jan')).toMatchObject({ date: 'jan', otherDate: null })
    expect(understand('Aizawl on 12 March')).toMatchObject({ date: null, otherDate: '12 March' })
  })
  it('moves typed budgets onto ₹5,000 steps without cutting the top', () => {
    expect(toRange(null, 9000)).toEqual([5000, 10000])
    expect(toRange(6000, 14000)).toEqual([5000, 15000])
    expect(toRange(null, 3000)).toEqual([5000, 10000])
    expect(understand('Aizawl, 5k-15k each')).toMatchObject({ from: 5000, limit: 15000 })
    expect(understand('Aizawl, 5-7 February, 6 people').limit).toBeNull()
  })
  it('handles short requests', () => {
    expect(ask(base(), 'Kabir can\'t come').leave).toBe('kabir')
    expect(ask(base(), 'skip reiek').proposal!.next.places).not.toContain('reiek')
    expect(ask(base(), 'keep it under 9000').proposal!.after).toBeLessThanOrEqual(9000)
    expect(ask(base(), 'under 4000').text).toMatch(/can't reach/)
    expect(ask(base(), 'book me a yacht').chips).toBeTruthy()
  })
})

describe('what the agent shows of its work', () => {
  it('marks only the words it used and keeps the message intact', () => {
    const p = phrases(STARTER)
    expect(p.map((x) => x.text).join('')).toBe(STARTER)
    expect(p.filter((x) => x.hit).map((x) => x.text)).toEqual(expect.arrayContaining(['Six of us', 'New Year weekend', '1–3 January', '₹5,000 to ₹10,000', 'to Aizawl', 'from Guwahati', 'sunsets', 'stars', 'not long drives', 'vegetarian']))
    expect(phrases('hello there').some((x) => x.hit)).toBe(false)
  })
  it('reports how many combinations it really compared', () => {
    const all = findOptions(base(), Infinity).tried
    expect(all).toBeGreaterThan(1)
    expect(findOptions({ ...base(), locks: ['stay', 'train'] }, Infinity).tried).toBeLessThan(all)
  })
})

describe('choices before the plan', () => {
  const group = (): Trip => ({ ...base(), wishes: ['views', 'trek'], food: ['Vegetarian'], been: ['nongjrong'] })
  it('prefers the place that is new to everyone', () => {
    const t = group()
    expect(destFit(t, 'nongjrong').been).toBe(true)
    expect(destFit(t, 'aizawl').score).toBeGreaterThan(destFit(t, 'nongjrong').score)
    expect(destFit(t, 'aizawl')).toMatchObject({ each: 9500, over: 0 })
  })
  it('shows what flying does to the whole trip, and can go back', () => {
    const fly = swapTrain(base(), 'alliance')
    expect(fly).toMatchObject({ after: 14110, gap: 4110 })
    const back = findOptions(fly.next).within[0]
    expect(back.next.train).toBe('ac3')
    expect(back.after).toBe(9500)
    expect(findOptions(base()).within.some((p) => isAir(p.next.train))).toBe(false)
  })
  it('keeps every chosen place in the itinerary, by train or by air', () => {
    for (const more of [false, true])
      for (const date of ['ny', 'feb', 'jan'] as const)
        for (const train of ['ac3', 'alliance'] as const) {
          const t = { ...(more ? south(base()) : base()), train, date, eats: Object.keys(EATS) as EatId[] }
          expect(itinerary(t).flatMap((d) => d.slots.flatMap((x) => x.place ?? x.eat ?? [])).sort()).toEqual([...t.places, ...t.eats].sort())
        }
  })
  it('starts from a plan with the waterfall when it is asked for', () => {
    const t = { ...base(), wishes: ['falls' as const] }
    expect(wishMet(base(), 'falls')).toBe(false)
    expect(wishMet({ ...t, ...suggest(t) }, 'falls')).toBe(true)
  })
  it('takes food at a place out with the place', () => {
    expect(toggle(base(), 'reiek').eats).not.toContain('gunners')
    expect(costs(toggle(base(), 'mizodiner')).each).toBe(9100)
    expect(ask(base(), 'add red pepper').proposal!.next.eats).toContain('redpepper')
    expect(ask(toggle(base(), 'reiek'), "add gunner's inn").proposal).toBeUndefined()
  })
  it('names the wish a change takes away', () => {
    const p = togglePlace(group(), 'reiek')
    expect(lostWishes(p.base, p.next)).toMatchObject([{ wish: 'trek' }])
  })
  it('treats a missing budget as no limit', () => {
    const t = { ...base(), budget: null }
    expect(gapOf(south(t))).toBe(0)
    expect(findOptions(without(t, 'kabir')).within.length).toBeGreaterThan(0)
  })
  it('asks the stay about this group, and never calls a listing confirmed', () => {
    const t = group()
    expect(stayAnswers(t, 'hillcrest').some((x) => x.q === 'Vegetarian dinner?')).toBe(true)
    expect(stayStatus(t, 'tlangview').check).toBe('listed')
    expect(stayStatus({ ...t, stayOk: ['tlangview'] }, 'tlangview').check).toBe('confirmed')
    expect(stayStatus({ ...t, stayOk: ['lodge'] }, 'lodge').check).toBe('unable')
  })
})

describe('New Year weekend', () => {
  const peak = (budget: number): Trip => ({ ...base(), date: 'ny', budget })
  it('costs more, and nothing fits ₹10,000 however much is cut', () => {
    expect(costs(peak(10000)).each).toBe(13600)
    expect(findOptions(peak(10000)).closest.after).toBe(11250)
    expect(outOfReach(peak(10000))).toBe(true)
    expect(outOfReach(base())).toBe(false)
  })
  it('fits once the budget goes up, through a dropout and a sell-out', () => {
    expect(outOfReach(peak(15000))).toBe(false)
    const left = without(peak(15000), 'kabir')
    expect(costs(left).each).toBe(15200)
    const fix = findOptions(left).within[0]
    expect(fix.after).toBe(12800)
    const sold = findOptions({ ...fix.next, soldOut: ['hillcrest'], booking: { train: 'held', stay: 'none' } }).within[0]
    expect(sold.next.stay).toBe('tlangview')
    expect(sold.after).toBe(14600)
  })
  it('has somewhere similar inside the budget', () => {
    expect(destFit(peak(10000), 'nongjrong')).toMatchObject({ each: 8700, over: 0 })
    expect(destFit(peak(10000), 'aizawl').over).toBe(3600)
  })
  it('reads New Year in words or as dates', () => {
    for (const x of ['Aizawl for New Year', 'Aizawl, 1-3 January', 'Aizawl on 1st Jan']) expect(understand(x).date).toBe('ny')
  })
})

describe('stops people add themselves', () => {
  const add = (own: NonNullable<Trip['own']>, more: Partial<Trip> = {}) => ({ ...newTrip(), date: 'ny' as const, ...more, own })
  const stop = (id: string, group: 'see' | 'eat', cost = 0) => ({ id, name: id, by: 'Zoya', group, cost })
  it('puts each one in a free gap, by train and by air, also on the long day south', () => {
    for (const train of ['ac3', 'alliance'] as const) for (const places of [newTrip().places, ['sunrise', 'hmuifang', 'vantawng', 'stars'] as Trip['places']]) {
      const days = itinerary(add([stop('one', 'see'), stop('two', 'eat')], { train, places }))
      const own = days.flatMap((d) => d.slots.filter((s) => s.own).map((s) => ({ s, d })))
      expect(own).toHaveLength(2)
      for (const { s, d } of own) expect(d.slots.filter((x) => x.time === s.time)).toHaveLength(1)
    }
  })
  it('adds a known price to the trip and nothing for an unknown one', () => {
    const base = costs(add([])).each
    expect(costs(add([stop('loft', 'eat', 500)])).each).toBe(base + 500)
    expect(costs(add([stop('My aunt’s house', 'see')])).each).toBe(base)
  })
})
