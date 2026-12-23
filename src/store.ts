import { useSyncExternalStore } from 'react'
import { SAMPLE_REPLIES, STAYS } from './engine/data'
import { active, costs, merge, newTrip, stayStatus } from './engine/engine'
import type { Member, Proposal, Trip } from './engine/types'

// One trip record shared by every phone on the page and every tab in this browser.
// The storage event keeps tabs in step. There is no server.
const KEY = 'group-trip-v2'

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
  setTrip(() => newTrip())
}

export const AGENT = 'Trip agent'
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

export function reply(id: string, values?: Partial<Member>) {
  setTrip((t) => {
    const m = t.members.find((x) => x.id === id)
    if (!m || (m.responded && !values)) return t
    return log(patchMember(t, id, { ...SAMPLE_REPLIES[id], ...values, responded: true }), m.name, m.responded ? 'updated their details' : 'added their details')
  })
}

/** Friends answer one by one. Zoya is left for the reviewer to fill in by hand. */
export function simulateReplies() {
  active(trip).filter((m) => !m.responded && m.id !== 'zoya').forEach((m, i) => later(700 + i * 750, () => reply(m.id)))
}

export const confirmPlan = (id: string) =>
  setTrip((t) => {
    const m = t.members.find((x) => x.id === id)
    if (!m || m.status === 'left' || m.approvedVersion >= t.version) return t
    return log(patchMember(t, id, { approvedVersion: t.version, seenVersion: t.version }), m.name, "is in")
  })

export function askToConfirm() {
  setTrip((t) => log({ ...t, askedToConfirm: true }, 'Aarav', 'asked everyone to confirm'))
  simulateConfirmations()
}

function simulateConfirmations() {
  const v = trip.version
  active(trip).filter((m) => m.role !== 'coordinator' && m.approvedVersion < v)
    .sort((a, b) => Number(a.id === 'zoya') - Number(b.id === 'zoya'))
    .forEach((m, i) => later(800 + i * 700 + (m.id === 'zoya' ? 2200 : 0), () => { if (trip.version === v) confirmPlan(m.id) }))
}

// Sample replies run on timers, so pick them up again after a reload.
if (trip.chatStep === 'replies' || trip.chatStep === 'dated') simulateReplies()
if (trip.askedToConfirm && trip.stage === 'review') simulateConfirmations()
if (trip.rechecking) finishRoomCheck()
