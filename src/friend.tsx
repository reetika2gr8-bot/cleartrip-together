import { useState, type ReactNode } from 'react'
import { Check, EyeOff, Lock } from 'lucide-react'
import { AgentStrip } from './agent'
import { DATES, DESTS, WISHES } from './engine/data'
import { costs } from './engine/engine'
import type { DateId, DestId, Member, Wish } from './engine/types'
import { PlanScreen } from './plan'
import { confirmPlan, log, patchMember, reply, setTrip, useTrip } from './store'
import { FeedWho, Money, Thumb } from './ui'

const STAGE_TEXT: Record<string, string> = {
  home: 'Aarav is getting started', chat: 'Aarav is sorting out dates', where: 'Aarav is choosing where to go', travel: 'Aarav is choosing how to get there', stay: 'The agent is checking the stay', places: 'Aarav is choosing places', compare: 'Aarav is comparing two plans',
}

const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x])

export function DetailsForm({ me, planned, onDone, children }: { me: Member; planned: boolean; onDone: () => void; children: ReactNode }) {
  const [dates, setDates] = useState<DateId[]>(me.freeDates)
  const [limit, setLimit] = useState(me.limit ? String(me.limit) : '')
  const [food, setFood] = useState(me.food)
  const [wishes, setWishes] = useState<Wish[]>(me.wishes)
  const [been, setBeen] = useState<DestId[]>(me.been)
  const n = Number(limit.replace(/\D/g, ''))
  const bad = limit !== '' && n < 1000
  return (
    <form className="screen" onSubmit={(e) => { e.preventDefault(); if (!bad && dates.length) { reply(me.id, { freeDates: dates, limit: limit ? n : null, food, wishes, been }); onDone() } }}>
      <div className="scroll details">{children}
      <fieldset><legend>Which dates work for you?</legend>
        {(['feb', 'jan'] as const).map((d) => (
          <label className="check-row" key={d}><input type="checkbox" checked={dates.includes(d)} onChange={() => setDates((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))} /><span>{DATES[d].label}</span></label>
        ))}
        {!dates.length && <p className="err" role="alert">Pick at least one, so the plan can include you.</p>}
      </fieldset>
      <fieldset><legend>What would make it a good trip?</legend><div className="chips">
        {(Object.keys(WISHES) as Wish[]).map((w) => <button type="button" key={w} className={'chip ' + (wishes.includes(w) ? 'on' : '')} aria-pressed={wishes.includes(w)} onClick={() => setWishes(toggle(wishes, w))}>{WISHES[w].label}</button>)}
      </div><p className="hint">Friends can see this, so the agent can explain its choices.</p></fieldset>
      {!planned && <fieldset><legend>Have you been to any of these?</legend><div className="chips">
        {(Object.keys(DESTS) as DestId[]).map((d) => <button type="button" key={d} className={'chip ' + (been.includes(d) ? 'on' : '')} aria-pressed={been.includes(d)} onClick={() => setBeen(toggle(been, d))}>{DESTS[d].name}</button>)}
      </div></fieldset>}
      <div><label className="lbl" htmlFor={'limit-' + me.id}>The most you want to spend</label>
        <div className="rupee-input"><span>₹</span><input id={'limit-' + me.id} inputMode="numeric" placeholder="No limit" value={limit} onChange={(e) => setLimit(e.target.value.replace(/[^\d,]/g, ''))} aria-describedby={'lim-note-' + me.id} /></div>
        {bad ? <p className="err" role="alert">That looks too low. Enter at least ₹1,000 or leave it empty.</p> : <p className="hint" id={'lim-note-' + me.id}><EyeOff size={14} /> Only used to check the plan. Friends won't see your number or your name with it.</p>}
      </div>
      <fieldset><legend>Food</legend><div className="chips">
        {['No preference', 'Vegetarian', 'Jain', 'Halal'].map((f) => <button type="button" key={f} className={'chip ' + (food === f ? 'on' : '')} aria-pressed={food === f} onClick={() => setFood(f)}>{f}</button>)}
      </div></fieldset>
      </div>
      <div className="dock"><button className="btn" type="submit">{me.responded ? 'Save changes' : 'Add my details'}</button></div>
    </form>
  )
}

export function FriendApp({ id }: { id: string }) {
  const t = useTrip()
  const me = t.members.find((m) => m.id === id)
  const [editing, setEditing] = useState(false)
  if (!me) return <div className="screen pad"><h1>This trip has started over</h1><p>Ask Aarav for a new link.</p></div>
  if (t.chatStep === 'empty' || t.chatStep === 'understood')
    return <div className="screen pad empty"><FriendEmpty /><h1>No trip to show yet</h1><p>When Aarav shares the trip link, it opens here and stays up to date.</p></div>
  if (me.status === 'left')
    return <div className="screen pad empty"><FriendEmpty /><h1>You've left this trip</h1><p>Aarav has been told. You can still ask to rejoin until it's booked.</p></div>

  if (!me.responded || editing)
    return (
      <DetailsForm me={me} planned={t.destination !== null} onDone={() => setEditing(false)}>
        <p className="kicker">Shared trip</p>
        <h1>{me.responded ? 'Your details' : `Aarav is planning ${t.destination ? DESTS[t.destination].name : 'a trip'} for ${t.members.filter((m) => m.status === 'in').length} of you`}</h1>
        <p className="muted">{me.responded ? 'Aarav will see that something changed, not your limit.' : "Add what matters to you. You don't have to plan anything else."}</p>
      </DetailsForm>
    )

  if (['home', 'chat', 'where', 'travel', 'places', 'compare', 'stay'].includes(t.stage))
    return (
      <div className="screen">
        <div className="scroll">
        <p className="kicker live"><i /> Live</p>
        <h1>{STAGE_TEXT[t.stage]}</h1>
        <div className="friend-agent"><AgentStrip state={t.work?.state === 'needs' || !t.work ? 'done' : t.work.state} text={!t.work || t.work.state === 'needs' ? "Waiting for Aarav to choose" : t.work.text} /></div>
        <p className="muted">You're done for now. The plan appears here as soon as there is one.</p>
        {t.stage === 'where' && <div className="dest-tabs">{(Object.keys(DESTS) as DestId[]).map((d) => <div key={d}><Thumb name={d} /><b>{DESTS[d].name}</b></div>)}</div>}
        {t.stage === 'compare' && <div className="card soft"><p>Two plans are being compared:</p><p><b>Scenic Escape</b> and <b>Explore More</b></p></div>}
        <h2>What's happened so far</h2>
        <ul className="feed">{t.feed.slice(0, 7).map((f) => <li key={f.id} className="feed-in row"><FeedWho who={f.who} text={f.text} /></li>)}</ul>
        </div>
        <div className="dock"><button className="btn ghost" onClick={() => setEditing(true)}>Change my details</button></div>
      </div>
    )

  const confirmed = me.approvedVersion >= t.version
  return (
    <PlanScreen viewer={me} onEditDetails={() => setEditing(true)} footer={
      t.stage === 'booked' ? <p className="center ok"><Check size={18} /> Booked for everyone (simulated)</p>
      : <div className="row">
          {me.role === 'viewer' && (me.asksToHelp
            ? <button className="btn ghost" disabled><Lock size={15} /> Asked Aarav</button>
            : <button className="btn ghost" onClick={() => setTrip((x) => log(patchMember(x, id, { asksToHelp: true }), me.name, 'asked to help plan'))}>Help plan</button>)}
          <button className={'btn grow ' + (confirmed ? 'done' : '')} disabled={confirmed} onClick={() => confirmPlan(id)}>{confirmed ? <><Check size={18} /> You're in</> : <>I'm in for <Money value={costs(t).each} /></>}</button>
        </div>
    } />
  )
}

const FriendEmpty = () => (
  <svg width="180" height="120" viewBox="0 0 180 120" aria-hidden="true"><circle cx="64" cy="28" r="13" fill="#FFC733" /><path d="M0 120 Q60 62 122 120Z" fill="#F7D47B" /><path d="M58 120 Q122 52 180 120Z" fill="#FFC733" /><rect x="112" y="36" width="15" height="58" rx="7.500" fill="#6DB45C" /><path d="M112 68h-9a8 8 0 0 1-8-8v-7" stroke="#6DB45C" strokeWidth="9" fill="none" strokeLinecap="round" /><path d="M127 60h9a8 8 0 0 0 8-8v-5" stroke="#6DB45C" strokeWidth="9" fill="none" strokeLinecap="round" /></svg>
)
