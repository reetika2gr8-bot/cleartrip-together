import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, BedDouble, Car, Check, ChevronRight, CircleAlert, Share2, LoaderCircle, Lock, LockOpen, Phone, Plane, TrainFront, X } from 'lucide-react'
import { CARS, DATES, DESTS, EATS, PLACES, STAYS, TRAINS, WISHES } from './engine/data'
import { active, andList, costs, driveHours, findOptions, fitRooms, gapOf, itinerary, lostWishes, roomText, rupees, stayStatus, swapStay, isAir, nameOf, swapTrain, toggleEat, togglePlace, wishMet } from './engine/engine'
import { StayAnswers } from './decide'
import { AgentMark, AgentStrip, Worked, planSteps } from './agent'
import { ChatBox } from './chat'
import { ask, type Answer } from './engine/intent'
import type { EatId, Member, Piece, PlaceId, Proposal, StayId, TrainId, Trip } from './engine/types'
import { commit, getTrip, log, patchMember, setTrip, useTrip, dropOwn } from './store'
import { Avatar, Delta, FeedWho, Money, Photo, Sheet, Thumb, photoOf } from './ui'
import { TripMap } from './map'

type Tab = 'plan' | 'costs' | 'friends' | 'updates'

/** The picture that stands for a day, most memorable stop first. */
const DAY_PIC: PlaceId[] = ['reiek', 'vantawng', 'hmuifang', 'durtlang', 'stars', 'temple', 'sunrise']

export function ProposalBody({ p }: { p: Proposal }) {
  const lost = lostWishes(p.base, p.next)
  return (
    <>
      <div className="price-move"><span className="old">{rupees(p.before)}</span><span aria-hidden="true">→</span><b>{rupees(p.after)}</b><span className="muted">each</span><Delta value={p.after - p.before} /></div>
      {p.reason && <p className="why"><span>Why</span>{p.reason}</p>}
      <ul className="diff">{p.changed.map((r) => <li key={r.key + r.label}><span>{r.label}</span><div><s>{r.before}</s><b>{r.after}</b></div></li>)}</ul>
      <p className="same"><b>Stays the same:</b> {p.unchanged.join(' · ')}</p>
      {lost.length > 0 && <p className="note warn"><CircleAlert size={17} /> <span>This takes out {andList(lost.map((r) => WISHES[r.wish].short))}, which was asked for.</span></p>}
      {p.gap > 0 && <p className="note bad"><CircleAlert size={17} /> This is {rupees(p.gap)} over budget.</p>}
    </>
  )
}

export function ProposalSheet({ p, by, onClose }: { p: Proposal; by: string; onClose: () => void }) {
  if (p.blockedByLock)
    return (
      <Sheet title={`You locked ${p.blockedByLock}`} onClose={onClose} footer={<button className="btn" onClick={onClose}>Keep it locked</button>}>
        <p>Locked parts stay put, even when I look for savings. Unlock it on the plan first if you want to change it.</p>
      </Sheet>
    )
  return (
    <Sheet title={p.title} onClose={onClose} footer={<div className="row"><button className="btn ghost" onClick={onClose}>Not now</button><button className="btn grow" onClick={() => { commit(p, by); onClose() }}>Apply change</button></div>}>
      <ProposalBody p={p} />
      <p className="hint">Friends will be asked to confirm again.</p>
    </Sheet>
  )
}

const StayCheck = ({ t, id, rechecking }: { t: Trip; id: StayId; rechecking?: boolean }) => {
  const s = stayStatus(t, id)
  if (rechecking) return <span className="check-status listed" role="status"><LoaderCircle size={14} className="spin" />Asking about the rooms</span>
  return <span className={'check-status ' + s.check}>{s.check === 'confirmed' ? <Check size={14} /> : s.check === 'listed' ? <CircleAlert size={14} /> : <Phone size={14} />}{s.text}</span>
}

export function PlanScreen({ viewer, onBack, footer, onShare, onLeave }: { viewer: Member; onBack?: () => void; footer: ReactNode; onShare?: () => void; onLeave?: (id: string) => void }) {
  const t = useTrip()
  const [tab, setTab] = useState<Tab>('plan')
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [sheet, setSheet] = useState<'stay' | 'train' | 'gap' | 'asked' | null>(null)
  const canEdit = viewer.role !== 'viewer' && t.stage !== 'booked'
  const c = costs(t)
  const gap = gapOf(t)
  const news = viewer.role === 'coordinator' ? [] : t.feed.filter((f) => f.version > viewer.seenVersion && f.pieces.length > 0 && f.who !== viewer.name)
  const fresh = new Set(news.flatMap((f) => f.pieces))
  const waitingHelp = t.members.filter((m) => m.asksToHelp && m.role === 'viewer')
  const [asking, setAsking] = useState('')
  const isLocked = (p: Piece) => t.locks.includes(p)
  const lock = (p: Piece) => setTrip((x) => ({ ...x, locks: isLocked(p) ? x.locks.filter((l) => l !== p) : [...x.locks, p] }))

  // First look at the plan is not a "change".
  useEffect(() => { if (viewer.seenVersion === 0) setTrip((x) => patchMember(x, viewer.id, { seenVersion: x.version })) }, [viewer.id, viewer.seenVersion])

  const LockBtn = ({ p, name }: { p: Piece; name: string }) => canEdit ? (
    <button className={'icon-btn small ' + (isLocked(p) ? 'locked' : '')} aria-pressed={isLocked(p)} aria-label={`${isLocked(p) ? 'Unlock' : 'Lock'} ${name}`} onClick={() => lock(p)}>{isLocked(p) ? <Lock size={16} /> : <LockOpen size={16} />}</button>
  ) : isLocked(p) ? <Lock size={14} className="muted" aria-label="Locked" /> : null

  return (
    <div className="screen plan">
      <header className="plan-head">
        <div className="bar">
          {onBack && <button className="icon-btn" aria-label="Back" onClick={onBack}><ArrowLeft size={22} /></button>}
          <div className="grow"><h1>{DESTS[t.destination ?? 'aizawl'].name}</h1><p>{DATES[t.date ?? 'ny'].short} · {active(t).length} friends</p></div>
          {viewer.role !== 'coordinator' && <span className="kicker live"><i /> Live</span>}
          {onShare && t.stage !== 'booked' && <button className="share-btn" onClick={onShare}><Share2 size={16} /> Share</button>}
        </div>
        <div className="price-row"><div><strong><Money value={c.each} /></strong> each</div><span className="muted"><Money value={c.total} /> in total</span></div>
        {t.stage !== 'booked' && <AgentStrip publish={viewer.role === 'coordinator'} state={asking || t.rechecking ? 'working' : gap > 0 && canEdit ? 'needs' : 'done'}
          text={asking ? `Working on “${asking}”` : t.rechecking ? `Asking ${STAYS[t.stay].name} about the rooms` : gap > 0 ? (canEdit ? 'Over budget. I can fix it' : 'Over budget. Aarav can fix it') : t.budget ? 'Checked and ready' : 'Checked. No budget set'} />}
        {gap > 0
          ? <button className="limit bad" onClick={() => canEdit && setSheet('gap')}><CircleAlert size={16} /><span className="grow">{rupees(gap)} over budget</span>{canEdit && <b>Fix</b>}</button>
          : t.budget && <p className="limit good"><Check size={16} /> {t.budget > c.each ? `${rupees(t.budget - c.each)} each under budget` : 'Within budget'}</p>}
        <div className="tabs" role="tablist">
          {(['plan', 'costs', 'friends', 'updates'] as Tab[]).map((x) => <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}>{x[0].toUpperCase() + x.slice(1)}{x === 'friends' && waitingHelp.length > 0 && viewer.role === 'coordinator' && <i className="dot" aria-label="New request" />}</button>)}
        </div>
      </header>

      <div className="scroll">
        {news.length > 0 && (
          <div className="news" role="status"><div className="grow"><b>{news.length === 1 ? '1 change' : `${news.length} changes`} since you last looked</b>{news.slice(0, 3).map((f) => <p key={f.id}>{f.who} {f.text}{f.delta ? <> <Delta value={f.delta} /></> : null}</p>)}</div>
            <button className="link" onClick={() => setTrip((x) => patchMember(x, viewer.id, { seenVersion: x.version }))}>Got it</button></div>
        )}

        {tab === 'plan' && <>
          <Worked steps={planSteps(t)} title="What I checked for this plan" unsure="I couldn't check weather or road conditions." />
          <section className="pieces">
            <div className={'piece ' + (fresh.has('train') ? 'fresh' : '')}>{isAir(t.train) ? <Plane size={22} /> : <TrainFront size={22} />}<div className="grow"><b>{TRAINS[t.train].trip}, both ways</b><p>{TRAINS[t.train].name} · {TRAINS[t.train].times}{t.booking.train === 'held' ? ' · Seats held' : ''}</p></div>
              <LockBtn p="train" name="travel" />{canEdit && t.booking.train !== 'held' && <button className="link" onClick={() => setSheet('train')}>Swap</button>}</div>
            <div className={'piece ' + (fresh.has('stay') ? 'fresh' : '')}>{photoOf(t.stay) ? <Thumb name={t.stay} /> : <BedDouble size={22} />}<div className="grow"><b>{STAYS[t.stay].name}</b><p>{STAYS[t.stay].area} · {roomText(t.rooms)}</p><button className="asked-link" onClick={() => setSheet('asked')}><StayCheck t={t} id={t.stay} rechecking={t.rechecking} /><ChevronRight size={14} /></button></div>
              <LockBtn p="stay" name="stay" />{canEdit && <button className="link" onClick={() => setSheet('stay')}>Swap</button>}</div>
            <div className={'piece ' + (fresh.has('car') ? 'fresh' : '')}><Car size={22} /><div className="grow"><b>{CARS[t.car].name} with driver</b><p>Arranged on arrival · about {driveHours(t)} hours of driving</p></div><LockBtn p="car" name="car" /></div>
          </section>
          <TripMap places={t.places} stay={t.stay} />
          {itinerary(t).map((d) => { const pic = DAY_PIC.find((p) => d.slots.some((s) => s.place === p)); return (
            <section className="day" key={d.day}>{pic && <Photo name={pic} kind={PLACES[pic].kind} />}<h2>{d.title}<span>{d.day}</span></h2>
              <ol>{d.slots.map((s) => (
                <li key={s.time + s.text} className={[s.place, s.eat].some((x) => x && fresh.has(x)) ? 'fresh' : ''}>
                  <time>{s.time}</time><div className="grow"><b>{s.text}</b>{s.note && <p className={s.note.startsWith('In time') ? 'good' : undefined}>{s.note}</p>}</div>
                  {s.place && <LockBtn p={s.place} name={s.text} />}
                  {s.place && canEdit && <button className="icon-btn small" aria-label={`Remove ${s.text}`} onClick={() => setProposal(togglePlace(t, s.place as PlaceId))}><X size={16} /></button>}
                  {s.eat && canEdit && <button className="icon-btn small" aria-label={`Remove ${s.text}`} onClick={() => setProposal(toggleEat(t, s.eat as EatId))}><X size={16} /></button>}
                  {s.own && canEdit && <button className="icon-btn small" aria-label={`Remove ${s.text}`} onClick={() => dropOwn(s.own!)}><X size={16} /></button>}
                </li>))}</ol>
              {d.main && canEdit && <div className="chips">
                {(Object.keys(PLACES) as PlaceId[]).filter((p) => !t.places.includes(p)).map((p) => <button key={p} className="chip" onClick={() => setProposal(togglePlace(t, p))}>Add {PLACES[p].name}</button>)}
                {(Object.keys(EATS) as EatId[]).filter((e) => !t.eats.includes(e) && (!EATS[e].near || t.places.includes(EATS[e].near))).map((e) => <button key={e} className="chip" onClick={() => setProposal(toggleEat(t, e))}>Add {nameOf(e)}</button>)}</div>}
            </section>
          ) })}
        </>}

        {tab === 'costs' && <section className="costs">
          {([['Book on Cleartrip', true], ['Pay on the trip (estimates)', false]] as const).map(([title, b]) => (
            <div key={title}><h2>{title}<span>{rupees(c.lines.filter((l) => l.bookable === b).reduce((a, l) => a + l.total, 0))}</span></h2>
              <ul>{c.lines.filter((l) => l.bookable === b).map((l) => <li key={l.key} className={fresh.has(l.key) ? 'fresh' : ''}><div className="grow"><b>{l.label}</b><p>{l.detail}{l.shared ? ` · shared by ${active(t).length}` : ''}</p></div><b><Money value={l.total} /></b></li>)}</ul></div>
          ))}
          <p className="hint">Sample prices. Shared costs are split equally, so they rise for everyone if someone leaves.</p>
        </section>}

        {tab === 'friends' && <section className="friends">
          {waitingHelp.length > 0 && viewer.role === 'coordinator' && waitingHelp.map((m) => (
            <div className="card ask-help" key={m.id}><p><b>{m.name} wants to help plan.</b> They could swap, add and remove things. Every change shows up here with their name.</p>
              <div className="row"><button className="btn ghost" onClick={() => setTrip((x) => patchMember(x, m.id, { asksToHelp: false }))}>Not now</button><button className="btn grow" onClick={() => setTrip((x) => log(patchMember(x, m.id, { role: 'helper', asksToHelp: false }), 'Aarav', `let ${m.name} help plan`))}>Let {m.name} edit</button></div></div>))}
          <ul>{t.members.map((m) => {
            const inn = m.approvedVersion >= t.version
            return <li key={m.id} className={m.status === 'left' ? 'gone' : ''}><Avatar name={m.name} dim={m.status === 'left'} /><div className="grow"><b>{m.name}{m.id === viewer.id ? ' (you)' : ''}</b><p>{m.role === 'coordinator' ? 'Planning the trip' : m.status === 'left' ? "Can't make it" : m.role === 'helper' ? 'Helping plan' : t.shared ? 'Following the plan' : 'Not invited yet'}</p>{m.role === 'coordinator' && t.wishes.length > 0 && <p className="wants">{t.wishes.map((w) => <span key={w} className={wishMet(t, w) ? 'met' : ''}>{wishMet(t, w) ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}{WISHES[w].label}</span>)}</p>}</div>
              {m.status === 'in' && m.role !== 'coordinator' && <span className={'tag ' + (inn ? 'ok' : '')}>{inn ? <><Check size={13} /> In</> : m.approvedVersion > 0 ? 'Plan changed' : 'Not confirmed'}</span>}
              {viewer.role === 'coordinator' && canEdit && m.role === 'helper' && <button className="link" onClick={() => setTrip((x) => log(patchMember(x, m.id, { role: 'viewer' }), 'Aarav', `took back editing from ${m.name}`))}>Stop editing</button>}</li>
          })}</ul>
          <p className="hint">Everyone can follow the plan and confirm. Only people Aarav allows can change it.</p>
        </section>}

        {tab === 'updates' && <section>
          {t.feed.length === 0 ? <p className="muted pad">Nothing has changed yet.</p> : <ul className="feed long">{t.feed.map((f) => <li key={f.id} className="feed-in"><FeedWho who={f.who} text={f.text} />{f.delta !== undefined && <Delta value={f.delta} />}</li>)}</ul>}
        </section>}
      </div>

      <div className={'dock' + (canEdit ? ' ai' : '')}>
        {canEdit && <AskBar by={viewer.name} onProposal={setProposal} onLeave={onLeave} onBusy={setAsking} />}
        {footer}
      </div>

      {sheet === 'stay' && <Sheet title="Swap the stay" onClose={() => setSheet(null)}>
        <div className="stack">{(Object.keys(STAYS) as StayId[]).map((s) => {
          const p = swapStay(t, s), st = STAYS[s], now = s === t.stay, sold = t.soldOut.includes(s), small = !fitRooms(s, active(t).length)
          return <button key={s} className="option" disabled={now || sold || small} onClick={() => { setSheet(null); setProposal(p) }}>
            <div className="grow"><b>{st.name}</b><p>{st.area} · {st.perks.join(' · ')}</p><StayCheck t={t} id={s} />{!st.bookable && <p className="err">Can't be booked on Cleartrip</p>}</div>
            <div className="right">{now ? 'Your pick' : sold ? 'Sold out' : small ? 'Too small' : <Delta value={p.after - p.before} />}{!now && !sold && <ChevronRight size={18} />}</div></button>
        })}</div></Sheet>}

      {sheet === 'train' && <Sheet title="Change how you travel" onClose={() => setSheet(null)}>
        <div className="stack">{(Object.keys(TRAINS) as TrainId[]).map((s) => {
          const p = swapTrain(t, s), now = s === t.train
          return <button key={s} className="option" disabled={now} onClick={() => { setSheet(null); setProposal(p) }}><div className="grow"><b>{TRAINS[s].trip}, {TRAINS[s].name}</b><p>{TRAINS[s].note}</p></div><div className="right">{now ? 'Your pick' : <><Delta value={p.after - p.before} /><ChevronRight size={18} /></>}</div></button>
        })}</div></Sheet>}

      {sheet === 'asked' && <Sheet title={`What I asked ${STAYS[t.stay].name}`} onClose={() => setSheet(null)}><StayAnswers t={t} id={t.stay} /><p className="hint">Simulated answers. No hotel was contacted.</p></Sheet>}

      {sheet === 'gap' && <GapSheet onClose={() => setSheet(null)} onPick={(p) => { setSheet(null); setProposal(p) }} />}
      {proposal && <ProposalSheet p={proposal} by={viewer.name} onClose={() => setProposal(null)} />}
    </div>
  )
}

export function GapSheet({ onClose, onPick }: { onClose: () => void; onPick: (p: Proposal) => void }) {
  const t = useTrip()
  const { within, closest, tried } = findOptions(t)
  const gap = gapOf(t)
  return (
    <Sheet title={within.length ? `Bring it down by ${rupees(gap)}` : 'Nothing fits the budget'} onClose={onClose}>
      {within.length ? <p>I compared {tried} combinations. These are within your budget, and the first one changes the least.</p>
        : <p>I compared {tried} combinations, and all of them cost more than your budget. The closest is <b>{rupees(closest.after)} each</b>, still {rupees(closest.gap)} over. You could take it and raise your budget, or unlock something.</p>}
      <div className="stack">{(within.length ? within : [closest]).map((p, i) => (
        <button key={i} className="option" onClick={() => onPick({ ...p, reason: within.length ? 'Brings the plan back within budget.' : 'The closest I can get to the budget.', feedText: 'brought the cost down' })}>
          <div className="grow">{i === 0 && within.length > 0 && <span className="suggested">Clara's pick</span>}<b>{p.title}</b><p>{rupees(p.after)} each</p></div><div className="right"><Delta value={p.after - p.before} /><ChevronRight size={18} /></div></button>))}</div>
    </Sheet>
  )
}

/** What happens between asking and the answer. Each line is something the engine does. */
const ASK_STEPS = ['Reading your request', 'Trying it on the plan', 'Checking the budget']

function AskBar({ by, onProposal, onLeave, onBusy }: { by: string; onBusy: (q: string) => void; onProposal: (p: Proposal) => void; onLeave?: (id: string) => void }) {
  const [text, setText] = useState('')
  const [answer, setAnswer] = useState<(Answer & { q: string }) | null>(null)
  const [pending, setPending] = useState('')
  const [step, setStep] = useState(0)
  const run = (q: string) => { if (q.trim() && !pending) { setText(''); setAnswer(null); setStep(0); setPending(q.trim()); onBusy(q.trim()) } }
  const finish = () => {
    const q = pending, a = ask(getTrip(), q)
    setPending(''); onBusy('')
    if (a.leave) { if (onLeave) { setAnswer(null); onLeave(a.leave) } else setAnswer({ q, text: 'Only Aarav can take someone off the trip.' }); return }
    setAnswer({ ...a, q })
  }
  useEffect(() => {
    if (!pending) return
    const id = window.setTimeout(() => (step < ASK_STEPS.length ? setStep(step + 1) : finish()), step < ASK_STEPS.length ? 480 : 0)
    return () => clearTimeout(id)
  }, [pending, step]) // finish reads the newest trip itself
  return (
    <div className="ask">
      {answer && <div className="answer" role="status"><AgentMark size={24} /><div className="grow"><button className="icon-btn small" aria-label="Dismiss" onClick={() => setAnswer(null)}><X size={16} /></button><p className="q">{answer.q}</p><p>{answer.text}</p>
        {answer.proposal && <button className="btn small" onClick={() => { onProposal(answer.proposal!); setAnswer(null) }}>See the change <Delta value={answer.proposal.after - answer.proposal.before} /></button>}
        {answer.chips && <div className="chips">{answer.chips.map((x) => <button key={x} className="chip" onClick={() => run(x)}>{x}</button>)}</div>}</div></div>}
      <ChatBox value={text} onChange={setText} onSend={run} placeholder="Ask Clara to change it" label={`Ask for a change as ${by}`} ideas={['Make it cheaper', 'Show another stay', 'Take a flight']}
        busy={pending ? ASK_STEPS[Math.min(step, ASK_STEPS.length - 1)] : undefined} onStop={() => { setPending(''); onBusy('') }} />
    </div>
  )
}
