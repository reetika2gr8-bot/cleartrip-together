import { describe, expect, it } from 'vitest'
import { active, destFit, itinerary, lostWishes, stayAnswers, stayStatus, wishMet, allConfirmed, costs, driveHours, findOptions, fits, gapOf, makeMembers, merge, newTrip, planFor, readyToBook, swapStay, swapTrain, togglePlace, without } from './engine'
import type { Trip } from './types'
import { ask, phrases, sentence, understand } from './intent'
import { STARTER } from './data'

const base = () => {
  const t = newTrip(6)
  t.date = 'feb'
  t.budget = 9000
  return planFor(t, 'Scenic Escape')
}

describe('fixture from PROJECT_CONTEXT.md', () => {
  it('starts at ₹8,500 each, ₹51,000 in total', () => {
    expect(costs(base())).toMatchObject({ each: 8500, total: 51000 })
  })
  it('Explore More breaks the limit by ₹600', () => {
    const t = planFor(base(), 'Explore More')
    expect(costs(t)).toMatchObject({ each: 9600, total: 57600 })
    expect(gapOf(t)).toBe(600)
    expect(driveHours(t)).toBeGreaterThan(driveHours(base()))
  })
  it('one person leaving costs everyone else more until it is repaired', () => {
    const left = without(base(), 'kabir')
    expect(costs(left)).toMatchObject({ each: 9300, total: 46500 })
    expect(gapOf(left)).toBe(300)
    const fix = findOptions(left).within[0]
    expect(costs(fix.next)).toMatchObject({ each: 8100, total: 40500 })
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
    expect(fix.after).toBe(8820)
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
    expect(readyToBook(planFor(t, 'Explore More'))).toMatch(/budget/)
  })
  it('totals always equal the sum of the lines, for every group size', () => {
    for (let n = 4; n <= 8; n++) {
      const t = planFor(newTrip(n), 'Explore More')
      expect(active(t)).toHaveLength(n)
      expect(fits(t)).toBe(true)
      expect(costs(t).total).toBe(costs(t).lines.reduce((a, l) => a + l.total, 0))
    }
  })
  it('resizes rooms and car when the group size is corrected before planning', () => {
    const t = planFor({ ...newTrip(6), members: makeMembers(5) }, 'Scenic Escape')
    expect(costs(t).each).toBe(8100)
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
    expect(costs(togglePlace(togglePlace(t, 'hmuifang').next, 'hmuifang').next).each).toBe(8500)
  })
})

describe('understanding text', () => {
  it('reads the starter prompt', () => {
    expect(understand(STARTER)).toMatchObject({ size: 6, date: 'feb', limit: 9000, named: ['aizawl', 'nongjrong'], been: ['nongjrong'], wishes: ['views', 'stars'], food: ['Vegetarian'], origin: 'Guwahati', pace: 'relaxed', small: false })
  })
  it('notices trips too small for the demo plan', () => {
    for (const x of ['a solo trip to Aizawl', 'two of us, 3 days', 'with my wife to Aizawl']) expect(understand(x).small).toBe(true)
    expect(understand(STARTER).small).toBe(false)
  })
  it('reads tapped answers the same way as typed ones', () => {
    const tapped = sentence({ where: ['aizawl', 'haflong'], date: 'feb', people: 5, limit: 9000, wishes: ['views', 'falls'], extra: { food: ['Vegetarian', 'Jain'], been: ['nongjrong'] } })
    expect(understand(tapped)).toMatchObject({ named: ['aizawl', 'haflong'], date: 'feb', size: 5, limit: 9000, small: false, wishes: ['views', 'falls'], food: ['Vegetarian', 'Jain'], been: ['nongjrong'] })
    expect(understand(sentence({ where: 'any', date: null, people: null, limit: 'any', wishes: 'any', extra: null }))).toMatchObject({ named: [], date: null, size: null, limit: null, destination: null })
  })
  it('does not take a past trip for a place to go', () => {
    expect(understand('eight of us, some have been to Haflong')).toMatchObject({ named: [], been: ['haflong'], destination: null })
  })
  it('says which dates it has no prices for', () => {
    expect(understand('Aizawl, 23-25 Jan')).toMatchObject({ date: 'jan', otherDate: null })
    expect(understand('Aizawl on 12 March')).toMatchObject({ date: null, otherDate: '12 March' })
  })
  it('handles short requests', () => {
    expect(ask(base(), 'Kabir can\'t come').leave).toBe('kabir')
    expect(ask(base(), 'skip reiek').proposal!.next.places).not.toContain('reiek')
    expect(ask(base(), 'keep it under 8000').proposal!.after).toBeLessThanOrEqual(8000)
    expect(ask(base(), 'under 4000').text).toMatch(/can't reach/)
    expect(ask(base(), 'book me a yacht').chips).toBeTruthy()
  })
})

describe('what the agent shows of its work', () => {
  it('marks only the words it used and keeps the message intact', () => {
    const p = phrases(STARTER)
    expect(p.map((x) => x.text).join('')).toBe(STARTER)
    expect(p.filter((x) => x.hit).map((x) => x.text)).toEqual(expect.arrayContaining(['Six of us', '5–7 February', '₹9,000', 'Aizawl', 'Nongjrong', 'from Guwahati', 'been to Nongjrong', 'sunsets', 'stars', 'not long drives', 'vegetarian']))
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
    expect(destFit(t, 'aizawl')).toMatchObject({ each: 8500, over: 0 })
  })
  it('shows what flying does to the whole trip, and can go back', () => {
    const fly = swapTrain(base(), 'flight')
    expect(fly).toMatchObject({ after: 14562, gap: 5562 })
    const back = findOptions(fly.next).within[0]
    expect(back.next.train).toBe('ac3')
    expect(back.after).toBe(8500)
    expect(findOptions(base()).within.some((p) => p.next.train === 'flight')).toBe(false)
  })
  it('keeps every chosen place in the itinerary, by train or by air', () => {
    for (const name of ['Scenic Escape', 'Explore More'] as const)
      for (const train of ['ac3', 'flight'] as const) {
        const t = planFor({ ...base(), train }, name)
        expect(itinerary(t).flatMap((d) => d.slots.flatMap((x) => x.place ?? [])).sort()).toEqual([...t.places].sort())
      }
  })
  it('knows which plan has the waterfall', () => {
    const t = { ...base(), wishes: ['falls' as const] }
    expect(wishMet(planFor(t, 'Scenic Escape'), 'falls')).toBe(false)
    expect(wishMet(planFor(t, 'Explore More'), 'falls')).toBe(true)
  })
  it('names the wish a change takes away', () => {
    const p = togglePlace(group(), 'reiek')
    expect(lostWishes(p.base, p.next)).toMatchObject([{ wish: 'trek' }])
  })
  it('treats a missing budget as no limit', () => {
    const t = { ...base(), budget: null }
    expect(gapOf(planFor(t, 'Explore More'))).toBe(0)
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
