import { Check, Lock } from 'lucide-react'
import { AgentStrip } from './agent'
import { FriendReview } from './friendreview'
import { DATES, DESTS } from './engine/data'
import { active, costs } from './engine/engine'
import type { DestId, Member, Topic } from './engine/types'
import { PlanScreen } from './plan'
import { confirmPlan, log, patchMember, setTrip, useTrip } from './store'
import { FeedWho, Money, Photo, Thumb, photoOf } from './ui'

const STAGE_TEXT: Record<string, string> = {
  home: 'Aarav is getting started', budget: 'Aarav is looking at the budget', chat: 'Aarav is telling Clara the details', where: 'Aarav is choosing where to go', travel: 'Aarav is choosing how to get there', stay: 'Aarav is choosing a hotel', places: 'Aarav is choosing places and food', route: 'Aarav is putting the days together', 'next-travel': 'The itinerary is settled', 'next-stay': 'The travel is settled',
}

const HelpButton = ({ me }: { me: Member }) => me.role !== 'viewer' ? null : me.asksToHelp
  ? <button className="btn ghost" disabled><Lock size={15} /> Asked Aarav</button>
  : <button className="btn ghost" onClick={() => setTrip((x) => log(patchMember(x, me.id, { asksToHelp: true }), me.name, 'asked to help plan'))}>Help plan</button>

/** What a friend sees. It follows the plan from the first details, and there is nothing to fill in. */
export function FriendApp({ id, onSkip }: { id: string; onSkip: () => void }) {
  const t = useTrip()
  const me = t.members.find((m) => m.id === id)
  if (!me) return <div className="screen pad"><h1>This trip has started over</h1><p>Ask Aarav for a new link.</p></div>
  if (t.chatStep === 'empty')
    return <div className="screen pad empty"><FriendEmpty /><h1>No trip to show yet</h1><p>When Aarav starts planning, you can follow it here live.</p><button className="btn ghost skip-here" onClick={onSkip}>Skip to Zoya's part</button></div>
  if (me.status === 'left')
    return <div className="screen pad empty"><FriendEmpty /><h1>You've left this trip</h1><p>Aarav has been told. You can still ask to rejoin until it's booked.</p></div>

  const idle = !t.work || t.work.state === 'needs' || t.stage.startsWith('next-')
  const place = t.destination ?? (t.wants.where.length === 1 ? t.wants.where[0] : null)
  if (t.stage.startsWith('ask-')) return <FriendReview key={t.stage} me={me} topic={t.stage.slice(4) as Topic} />
  if (['home', 'chat', 'where', 'budget', 'travel', 'places', 'route', 'stay', 'next-travel', 'next-stay'].includes(t.stage))
    return (
      <div className="screen">
        <div className="scroll">
        {place && photoOf(place) && <div className="hero low"><Photo name={place} /></div>}
        <p className="kicker live"><i /> Live</p>
        <h1>{STAGE_TEXT[t.stage]}</h1>
        <p className="muted">{place ? DESTS[place].name : 'A trip'}, {DATES[t.date ?? 'ny'].label}, for {active(t).length} of you</p>
        <div className="friend-agent"><AgentStrip state={idle ? 'done' : t.work!.state} text={idle ? 'Waiting for Aarav to choose' : t.work!.text} /></div>
        <p>You don't have to do anything. You'll be asked to look before anything is settled.</p>
        {t.stage === 'where' && <div className="dest-tabs">{(Object.keys(DESTS) as DestId[]).map((d) => <div key={d}><Thumb name={d} /><b>{DESTS[d].name}</b></div>)}</div>}
        <h2>What's happened so far</h2>
        <ul className="feed">{t.feed.slice(0, 7).map((f) => <li key={f.id} className="feed-in row"><FeedWho who={f.who} text={f.text} /></li>)}</ul>
        </div>
        {me.role === 'viewer' && <div className="dock"><HelpButton me={me} /></div>}
      </div>
    )

  const confirmed = me.approvedVersion >= t.version
  return (
    <PlanScreen viewer={me} footer={
      t.stage === 'booked' ? <p className="center ok"><Check size={18} /> Booked for everyone (simulated)</p>
      : <div className="row"><HelpButton me={me} />
          <button className={'btn grow ' + (confirmed ? 'done' : '')} disabled={confirmed} onClick={() => confirmPlan(id)}>{confirmed ? <><Check size={18} /> You're in</> : <>I'm in for <Money value={costs(t).each} /></>}</button>
        </div>
    } />
  )
}

const FriendEmpty = () => (
  <svg width="180" height="120" viewBox="0 0 180 120" aria-hidden="true"><circle cx="64" cy="28" r="13" fill="#FFC733" /><path d="M0 120 Q60 62 122 120Z" fill="#F7D47B" /><path d="M58 120 Q122 52 180 120Z" fill="#FFC733" /><rect x="112" y="36" width="15" height="58" rx="7.500" fill="#6DB45C" /><path d="M112 68h-9a8 8 0 0 1-8-8v-7" stroke="#6DB45C" strokeWidth="9" fill="none" strokeLinecap="round" /><path d="M127 60h9a8 8 0 0 0 8-8v-5" stroke="#6DB45C" strokeWidth="9" fill="none" strokeLinecap="round" /></svg>
)
