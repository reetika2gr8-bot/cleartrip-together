import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUp, BadgePercent, BedDouble, Briefcase, Check, ChevronRight, CircleAlert, CircleUser, EyeOff, House, LoaderCircle, MessageCircle, Moon, Pencil, RefreshCw, Route, Ticket, Users, X, Zap } from 'lucide-react'
import { CARS, DATES, DESTS, PLACES, SET_ASIDE, STARTER, STAYS, STORIES, TRAINS, WISHES } from './engine/data'
import { active, allConfirmed, andList, costs, driveHours, findOptions, gapOf, makeMembers, planFor, readyToBook, roomText, rupees, stayStatus, tasteClash, wishMet, wishRows, without } from './engine/engine'
import { anySet, EMPTY, names, sentence, understand, type Basics, type Field } from './engine/intent'
import type { AgentState, DateId, PlaceId, Proposal, Trip, Wish } from './engine/types'
import { Fields, Picker } from './fields'
import { AgentMark, AiPick, ReadText, Top, Trail, Worked, useSteps, type Step } from './agent'
import { StayStep, Travel, Where } from './decide'
import { PlanScreen, ProposalBody } from './plan'
import { AGENT, agentLog, askToConfirm, commit, confirmPlan, later, getTrip, log, reply, setTrip, simulateReplies, useTrip } from './store'
import { Avatar, FeedWho, MapSketch, Money, Photo, Sheet, StoryLine, Thumb, Delta } from './ui'

const go = (stage: Trip['stage']) => setTrip((t) => ({ ...t, stage }))

export function CoordinatorApp({ openFriend, failNext, onFailed }: { openFriend: (id: string) => void; failNext: boolean; onFailed: () => void }) {
  const t = useTrip()
  const [leaver, setLeaver] = useState('kabir')
  // Every visit starts on Home, even with a trip saved, so nobody lands mid-conversation.
  const [home, setHome] = useState<'home' | 'trips' | null>('home')
  if (t.stage === 'home' || home) return <Home start={home ?? 'home'} onOpen={() => { setHome(null); if (!t.prompt) go('meet') }} />
  const toHome = () => setHome('home')
  const drop = (id: string) => { setLeaver(id); go('dropout') }
  switch (t.stage) {
    case 'meet': return <Meet onBack={toHome} />
    case 'chat': return <Chat onBack={toHome} openFriend={openFriend} />
    case 'where': return <Where />
    case 'travel': return <Travel />
    case 'stay': return <StayStep />
    case 'places': return <Places failNext={failNext} onFailed={onFailed} />
    case 'compare': return <Compare />
    case 'dropout': return <DropOut id={leaver} />
    case 'review': return <Review />
    case 'booked': return <Booked onTrips={() => setHome('trips')} />
    default: return <PlanScreen viewer={t.members[0]} onBack={toHome} onLeave={drop} footer={
      <button className="btn" onClick={() => (t.dropoutDone || !active(t).some((m) => m.id === 'kabir') ? go('review') : drop('kabir'))}>Review and book</button>} />
  }
}

// ---------- 1. Home ----------

const TILE: Record<string, [string, string]> = { Hotels: ['#8E6FE0', '#6B45C9'], Flights: ['#5E9BFF', '#1F62F2'], Trains: ['#FFA08E', '#F26A55'], Buses: ['#3DBB78', '#149251'], Holidays: ['#4CCBD8', '#1BA3B5'] }
function TileArt({ name }: { name: string }) {
  const [a, b] = TILE[name]
  return (
    <svg viewBox="0 0 64 64" className="tile-art" aria-hidden="true"><defs><linearGradient id={'g' + name} x2="0" y2="1"><stop stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient><clipPath id={'c' + name}><circle cx="32" cy="32" r="32" /></clipPath></defs>
      <g clipPath={`url(#c${name})`}><rect width="64" height="64" fill={`url(#g${name})`} />
        {name === 'Hotels' && <><rect x="20" y="17" width="30" height="50" fill="#fff" /><path d="M17 17h36v5H17z" fill="#FF8A5C" />{[28, 38].map((y) => [25, 33, 41].map((x) => <rect key={x + '-' + y} x={x} y={y} width="5" height="6" fill="#2C6FB5" />))}<rect x="31" y="51" width="9" height="13" fill="#8DB9E0" /><path d="M13 64V47" stroke="#8A5A33" strokeWidth="2.500" /><path d="M13 47c-8-5-10 1-10 3 4-2 7-2 10-3 1-7 9-5 10-1-4-1-7 0-10 1z" fill="#1E9B55" /></>}
        {name === 'Flights' && <><path d="M-2 40C10 30 36 25 54 28c6 1 8 4 5 6-9 5-40 10-61 12z" fill="#fff" /><path d="M-2 43c22-2 44-6 60-10-7 7-40 13-60 14z" fill="#FF501B" /><path d="M20 38l20 1-24 14-7 1z" fill="#D9E5F7" />{[24, 30, 36, 42].map((x) => <circle key={x} cx={x} cy={34 - (x - 24) / 8} r="1.300" fill="#1B1B1B" />)}</>}
        {name === 'Trains' && <><path d="M0 58h64v8H0z" fill="#C94B39" /><path d="M8 20h34c9 0 15 9 15 19v11H8z" fill="#fff" /><path d="M8 40h49v6H8z" fill="#2C6FB5" />{[13, 24, 35].map((x) => <rect key={x} x={x} y="26" width="8" height="9" rx="1.500" fill="#1F4E86" />)}<path d="M46 26h3c3 2 4 5 5 9h-8z" fill="#1F4E86" /><circle cx="19" cy="52" r="4" fill="#333" /><circle cx="44" cy="52" r="4" fill="#333" /></>}
        {name === 'Buses' && <><path d="M0 54h64v12H0z" fill="#0F7A43" /><rect x="8" y="20" width="48" height="31" rx="4" fill="#fff" /><path d="M8 40h48v4H8z" fill="#FF501B" />{[12, 22, 32].map((x) => <rect key={x} x={x} y="25" width="8" height="10" fill="#22527F" />)}<rect x="43" y="25" width="13" height="13" fill="#22527F" /><circle cx="19" cy="52" r="5" fill="#222" /><circle cx="45" cy="52" r="5" fill="#222" /></>}
        {name === 'Holidays' && <><circle cx="15" cy="18" r="6" fill="#FFE07A" /><path d="M0 50h64v16H0z" fill="#F4D9A4" /><path d="M34 26L30 60" stroke="#7A5233" strokeWidth="2.500" /><path d="M11 32C15 15 47 9 57 33c-8-5-13-3-16 1-4-5-10-6-14-1-5-4-10-4-16-1z" fill="#fff" /><path d="M27 33c-1-9 2-16 8-18 6 3 8 11 6 19-4-5-10-6-14-1z" fill="#FF501B" /></>}
      </g></svg>
  )
}

function Home({ start, onOpen }: { start: 'home' | 'trips'; onOpen: () => void }) {
  const t = useTrip()
  const [tab, setTab] = useState(start)
  const [toast, setToast] = useState('')
  const nope = () => { setToast('Not part of this concept'); window.setTimeout(() => setToast(''), 1600) }
  const started = t.prompt !== ''
  const resume = started && (
    <button className="card resume" onClick={onOpen}><Thumb name="aizawl" /><div className="grow"><b>{t.destination ? DESTS[t.destination].name : 'Trip'} with {active(t).length - 1} friends</b><p>{t.stage === 'booked' ? 'Booked (simulated)' : t.planName ? `${t.planName} · ${rupees(costs(t).each)} each` : 'Picking up where you left off'}</p>{t.work && t.stage !== 'booked' && <p className="resume-agent"><AgentMark size={16} state={t.work.state} /> {t.work.text}</p>}</div><ChevronRight size={20} /></button>
  )
  return (
    <div className="screen home">
      <div className="scroll">
        {tab === 'home' ? <>
          <div className="brand"><svg width="21" height="21" viewBox="0 0 21 21" aria-hidden="true"><rect width="21" height="21" rx="5" fill="#FF501B" /><path d="M5.500 10.500l3.600 3.700 6.600-8" stroke="#fff" strokeWidth="2.600" fill="none" /></svg><span>cleartrip</span><i className="coins"><Zap size={13} fill="#fff" /> 0</i></div>
          <div className="tiles two">{['Hotels', 'Flights'].map((n) => <button key={n} className="tile" onClick={nope}><TileArt name={n} /><b>{n}</b></button>)}</div>
          <div className="tiles three">{['Trains', 'Buses', 'Holidays'].map((n) => <button key={n} className="tile" onClick={nope}><TileArt name={n} /><b>{n}</b></button>)}</div>
          <button className="clara-card" onClick={onOpen}><i className="badge">NEW</i><span className="clara-top"><AgentMark size={58} state="idle" /><span className="grow"><b>Plan a trip with Clara</b><span>Your AI travel agent, start to finish</span></span></span>
            <span className="clara-ask"><Typing lines={IDEAS} /><i className="send"><ArrowUp size={18} /></i></span></button>
          {resume && <><h2>Your trip</h2>{resume}</>}
          <h2>Recent searches</h2>
          <button className="recent" onClick={nope}><i>HOTELS</i><b>Goa</b><span>23 – 26 Jan 27</span></button>
        </> : <><h1 className="trips-title">My trips</h1>{resume || <div className="empty"><h2>No upcoming trip yet</h2><p>Tell Clara your idea and it will show up here.</p><button className="btn" onClick={onOpen}>Plan a trip with Clara</button></div>}</>}
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
      <nav className="tabbar" aria-label="Main">
        <button className={tab === 'home' ? 'on' : ''} onClick={() => setTab('home')}><House size={21} />Home</button>
        <button className={tab === 'trips' ? 'on' : ''} onClick={() => setTab('trips')}><Ticket size={21} />My Trips</button>
        <button onClick={nope}><Briefcase size={21} />Work</button><button onClick={nope}><CircleUser size={21} />Account</button><button onClick={nope}><BadgePercent size={21} />Offers</button>
      </nav>
    </div>
  )
}

const IDEAS = ['Three days in the hills with friends', 'A quiet weekend by the sea', 'Somewhere cool in May, not far']

/** Types out example ideas one after another, so the card looks like something you can talk to. */
function Typing({ lines }: { lines: string[] }) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [n, setN] = useState(still ? lines[0].length : 0)
  const [i, setI] = useState(0)
  useEffect(() => {
    if (still) return
    const full = n >= lines[i].length
    const id = window.setTimeout(() => { if (full) { setI((i + 1) % lines.length); setN(0) } else setN(n + 1) }, full ? 2200 : 45)
    return () => clearTimeout(id)
  }, [n, i, lines, still])
  return <span className="typing" aria-label={lines[0]}>{lines[i].slice(0, n)}<i /></span>
}

// ---------- 2. Meeting Clara ----------

const CAN: [typeof Route, string][] = [[Route, 'Compare places, routes and prices'], [Users, 'Ask your friends what they want'], [BedDouble, 'Check the hotel before you book it'], [RefreshCw, 'Fix the plan if something changes']]
const YOU: [typeof Route, string][] = [[MessageCircle, 'Tell me your idea in your own words'], [Pencil, 'Change anything, any time'], [Check, 'Say yes before I book anything']]

function Meet({ onBack }: { onBack: () => void }) {
  const list = (rows: typeof CAN) => <ul>{rows.map(([Icon, x]) => <li key={x}><Icon size={20} />{x}</li>)}</ul>
  return (
    <div className="screen">
      <div className="scroll meet">
        <header><button className="icon-btn" aria-label="Back" onClick={onBack}><ArrowLeft size={22} /></button><AgentMark size={92} state="idle" /><h1>Hi Aarav, I'm Clara</h1><p>I'm an AI travel agent. I do the planning work, and you make the decisions.</p></header>
        <section><h2>What I can do</h2>{list(CAN)}</section>
        <section><h2>What you do</h2>{list(YOU)}</section>
      </div>
      <div className="dock"><button className="btn" onClick={() => go('chat')}>Tell Clara your idea</button></div>
    </div>
  )
}

// ---------- 3. Conversation ----------

const wishesFrom = (words: string[]): Wish[] => [...new Set(words.flatMap((w): Wish[] => (w === 'sunrise' || w === 'sunset' || w === 'scenic' ? ['views'] : w === 'stargazing' ? ['stars'] : w === 'trek' ? ['trek'] : [])))]
/** Which places answer which wish. */
const WISH_PLACE: Partial<Record<Wish, PlaceId[]>> = { views: ['sunrise', 'durtlang'], stars: ['stars'], trek: ['reiek'], falls: ['vantawng'], culture: ['temple'] }

function Chat({ onBack, openFriend }: { onBack: () => void; openFriend: (id: string) => void }) {
  const t = useTrip()
  const [text, setText] = useState('')
  const [thinking, setThinking] = useState(false)
  const [problem, setProblem] = useState('')
  const [sheet, setSheet] = useState<'edit' | 'share' | 'self' | null>(null)
  const [basics, setBasics] = useState<Basics>(EMPTY)
  const [field, setField] = useState<Field | null>(null)
  const [copied, setCopied] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const replied = active(t).filter((m) => m.responded).length
  const enough = replied >= Math.min(4, active(t).length)
  useEffect(() => {
    if (!getTrip().prompt) return
    // Go to the newest part, but keep the top of Clara's summary in view on short phones.
    const box = end.current?.parentElement, brief = box?.querySelector<HTMLElement>('.brief')
    if (box && brief) box.scrollTo({ top: Math.min(box.scrollHeight, brief.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 12), behavior: 'smooth' })
    else end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [t.chatStep, enough, thinking, problem])

  const tapped = anySet(basics)
  const send = (typed: string) => {
    // Tapped answers become words, so tapping and typing are read in the same way.
    const raw = [sentence(basics), typed.trim()].filter(Boolean).join(' ')
    if (!raw) return
    const u = understand(raw)
    setProblem('')
    if (u.destination && !u.named.length) { setProblem(`I only have sample data for Aizawl, Nongjrong and Haflong in this demo, so I can't plan ${u.destination} yet.`); return }
    if (u.small) { setProblem('This demo can only plan for 4 to 8 people. Change the number and try again.'); return }
    if (!tapped && !u.named.length && !u.size && !u.days && !u.date && !u.limit && !u.interests.length) { setProblem("I couldn't find any trip details in that. Tap to add them, or try something like “six of us, three days in Aizawl”."); return }
    setText('')
    const size = Math.min(8, Math.max(4, u.size ?? 6))
    setThinking(true)
    setTrip((x) => ({ ...x, prompt: raw }))
    later(900, () => { setThinking(false); setTrip((x) => ({ ...x, members: makeMembers(size).map((m, i) => (i === 0 ? { ...m, limit: u.limit, wishes: wishesFrom(u.interests) } : m)), pace: u.pace, wants: { where: u.named, date: u.date, sure: [u.size && 'Who', (u.days || u.date) && 'When', /guwahati/i.test(raw) && 'From', /driv|travelling|relax|easy|slow|pack|adventur/i.test(raw) && 'Pace'].filter((x): x is string => !!x) }, chatStep: 'understood' })) })
  }
  const share = () => { setSheet(null); setTrip((x) => log({ ...x, chatStep: 'replies' }, 'Aarav', 'shared the trip')); simulateReplies() }
  const count = (d: DateId) => active(t).filter((m) => m.responded && m.freeDates.includes(d)).length
  const cant = (d: DateId) => active(t).filter((m) => m.responded && !m.freeDates.includes(d)).map((m) => m.name)
  const pick = (d: DateId) => setTrip((x) => log({ ...x, date: d, chatStep: 'dated' }, 'Aarav', `picked ${DATES[d].short}`))
  const best: DateId = count('jan') > count('feb') ? 'jan' : 'feb'

  const read = t.prompt ? understand(t.prompt) : null
  const fresh = !t.prompt && !problem
  const wants = t.wants, me = t.members[0]
  const place = wants.where.length ? names(wants.where) : 'Not decided yet'
  const facts: [string, string][] = read ? [
    ['Who', `${active(t).length} people`],
    ['Where', place],
    ['When', wants.date ? `${DATES[wants.date].label}, 3 days` : '3 days, dates not decided'],
    ['From', 'Guwahati'],
    ...(me.limit ? [['Budget', `Up to ${rupees(me.limit)} each`] as [string, string]] : []),
    ...(read.interests.length ? [['You want', andList(read.interests).replace(/^./, (c) => c.toUpperCase())] as [string, string]] : []),
    ['Pace', t.pace === 'relaxed' ? 'Little driving' : 'See a lot'],
  ] : []
  const given = (k: string) => ['Where', 'Budget', 'You want'].includes(k) || wants.sure.includes(k)
  // Before sending, the tapped answers wait here. After that they belong to the trip.
  const editing = t.chatStep === 'understood'
  const current: Basics = editing ? { where: wants.where.length ? wants.where : 'any', date: wants.date ?? 'any', people: active(t).length, limit: me.limit ?? 'any' } : basics
  const saveField = (b: Partial<Basics>) => {
    if (!editing) { setProblem(''); setBasics({ ...basics, ...b }); return }
    setTrip((x) => {
      const w = { ...x.wants, sure: [...x.wants.sure] }
      let members = x.members
      if (b.where) w.where = b.where === 'any' ? [] : b.where
      if (b.date) { w.date = b.date === 'any' ? null : b.date; w.sure.push('When') }
      if (b.people) { members = [x.members[0], ...makeMembers(b.people).slice(1)]; w.sure.push('Who') }
      if (b.limit) { const limit = b.limit === 'any' ? null : b.limit; members = members.map((m, i) => (i ? m : { ...m, limit })) }
      return { ...x, wants: w, members }
    })
  }
  const onlyAizawl = wants.where.length === 1 && wants.where[0] === 'aizawl'
  const nudgeZoya = () => { if (!t.members.find((m) => m.id === 'zoya')?.responded) later(1500, () => reply('zoya')) }
  const rewrite = () => { setBasics(EMPTY); setText(t.prompt); setSheet(null); setTrip((x) => ({ ...x, prompt: '', chatStep: 'empty' })) }
  const status: [AgentState, string] = thinking ? ['working', 'Reading your message']
    : problem ? ['needs', 'I need a bit more to go on']
    : t.chatStep === 'empty' ? ['idle', 'Ready when you are']
    : t.chatStep === 'understood' ? ['needs', 'Did I get this right?']
    : t.chatStep === 'dated' ? ['needs', onlyAizawl ? 'Shall I plan the journey?' : 'Shall I compare where to go?']
    : enough ? ['needs', 'I compared both dates. Pick one']
    : ['working', `Collecting details, ${replied} of ${active(t).length} in`]

  return (
    <div className="screen">
      <Top title={fresh ? 'Clara' : 'Plan a trip'} onBack={fresh ? () => go('meet') : onBack} agent={fresh ? undefined : status} />
      <div className="scroll chat">
        {fresh && <div className="opener"><AgentMark size={40} state="idle" /><div className="bubble agent"><b>Where would you like to go?</b><p>Add what you know, or just type your idea. I'll help with the rest.</p></div></div>}
        {problem && <div className="bubble agent bad" role="alert">{problem}</div>}
        {t.chatStep === 'empty' && !thinking && <Fields value={basics} onOpen={setField} />}
        {fresh && !text && !tapped && <button className="example" onClick={() => send(STARTER)}><b>Or use this example</b>“{STARTER}”</button>}
        {t.prompt && (thinking || t.chatStep === 'understood') && <div className="bubble me"><ReadText text={t.prompt} /></div>}
        {t.chatStep !== 'empty' && !thinking && <>
          {t.chatStep === 'understood' ? <div className="agent-block">
            <section className="brief" aria-label="What Clara understood"><header><h2>Here's what I understood</h2><button className="link" onClick={() => setSheet('edit')}><Pencil size={14} /> Edit</button></header>
              <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}{!given(k) && <small> My guess</small>}</dd></div>)}</dl></section>
            {read?.days && read.days !== 3 ? <p className="hint">You said {read.days} days. This demo only has a three-day plan, so I'm using that.</p> : null}
            {read?.otherDate && !wants.date ? <p className="hint">You said {read.otherDate}. This demo only has prices for {DATES.jan.label} and {DATES.feb.label}, so I'll ask your friends about those.</p> : null}
            {read?.size && read.size > 8 && active(t).length === 8 ? <p className="hint">You said {read.size} people. This demo can plan for 8 at most.</p> : null}
            <p><b>Next, let's ask your friends.</b> I need everyone's dates, budget and wishes before I plan.</p>
          </div> : <button className="brief-line" onClick={() => setSheet('edit')}><span className="grow"><b>{active(t).length} people, {wants.date ? DATES[wants.date].label : '3 days'}</b><small>{place}</small></span>Edit</button>}
        </>}
        {(t.chatStep === 'replies' || t.chatStep === 'dated') && <div className="agent-block"><p><b>{replied} of {active(t).length}</b> have added their details.</p>
          <ul className="replies">{active(t).map((m) => <li key={m.id} className={m.responded ? 'yes' : ''}><Avatar name={m.name} dim={!m.responded} /><div className="grow"><b>{m.name}</b>{m.responded && (m.wishes.length > 0 || m.been.length > 0) && <small>{m.wishes.length ? `Wants ${andList(m.wishes.map((w) => WISHES[w].short))}` : ''}{m.been.length ? `${m.wishes.length ? '. ' : ''}Been to ${andList(m.been.map((d) => DESTS[d].name))}` : ''}</small>}</div>{m.responded ? <Check size={16} /> : m.id === 'zoya' ? <button className="link" onClick={() => openFriend('zoya')}>Open Zoya's phone</button> : <small>Waiting</small>}</li>)}</ul></div>}
        {(t.chatStep === 'dated' || (t.chatStep === 'replies' && enough)) && <div className="agent-block"><p>{wants.date ? (cant(wants.date).length ? `${andList(cant(wants.date))} can't make your dates, ${DATES[wants.date].short}.` : `Everyone who has replied can make your dates, ${DATES[wants.date].short}.`) : cant('jan').length ? `${andList(cant('jan'))} can't make the January dates.` : 'Two sets of dates could work.'} I also checked the moon, because it changes how many stars you'll see.</p>
          <div className="stack">{([best, best === 'feb' ? 'jan' : 'feb'] as DateId[]).map((d, i) => (
            <button key={d} className={'option ' + (t.date === d ? 'picked' : '')} aria-pressed={t.date === d} onClick={() => pick(d)}><Moon size={20} fill={d === 'feb' ? 'none' : 'currentColor'} /><div className="grow">{i === 0 && <AiPick />}<b>{DATES[d].label}{wants.date === d && <small className="yours">Your dates</small>}</b><p>{count(d)} of {active(t).length} free · {DATES[d].moon}. {DATES[d].stars}.</p></div>{t.date === d && <Check size={20} />}</button>))}</div></div>}
        <div ref={end} />
      </div>
      <div className="dock">
        {t.chatStep === 'empty' || problem ? <><form className="ask-form" onSubmit={(e) => { e.preventDefault(); send(text) }}><textarea rows={text.length > 34 ? 3 : 1} value={text} onChange={(e) => setText(e.target.value)} placeholder={tapped ? 'Anything else? Like “we love sunrises”' : 'Or type your idea'} aria-label="Describe your trip" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text) } }} />{!tapped && <button className="send" aria-label="Send" disabled={!text.trim()}><ArrowUp size={20} /></button>}</form>{tapped && <button className="btn" onClick={() => send(text)}>Continue</button>}</>
          : t.chatStep === 'dated' ? <>{onlyAizawl && <button className="btn" onClick={() => { nudgeZoya(); setTrip((x) => log({ ...x, destination: 'aizawl', stage: 'travel' }, 'Aarav', 'chose Aizawl')) }}>Plan the trip to Aizawl</button>}<button className={onlyAizawl ? 'btn ghost' : 'btn'} onClick={() => { nudgeZoya(); go('where') }}>{onlyAizawl ? 'Compare other places first' : 'Compare where to go'}</button></>
          : t.chatStep === 'understood' && !thinking ? <><button className="btn" onClick={() => setSheet('share')}><Users size={18} /> Ask my friends</button><button className="btn ghost" onClick={() => setSheet('self')}>I'll answer for them</button></> : <p className="hint center">Nothing is booked until you say so.</p>}
      </div>

      {field && <Picker key={field} field={field} value={current} onSave={saveField} onClose={() => setField(null)} />}
      {sheet === 'edit' && !field && <Sheet title="Edit the trip" onClose={() => setSheet(null)} footer={<button className="btn" onClick={() => setSheet(null)}>Done</button>}>
        {editing ? <Fields value={current} onOpen={setField} /> : <p className="hint">The trip is already shared, so the group is fixed. If someone drops out, tell me on the plan.</p>}
        <b>Pace</b><div className="chips">{(['relaxed', 'packed'] as const).map((p) => <button key={p} className={'chip ' + (t.pace === p ? 'on' : '')} aria-pressed={t.pace === p} onClick={() => setTrip((x) => ({ ...x, pace: p, wants: { ...x.wants, sure: [...x.wants.sure, 'Pace'] } }))}>{p === 'relaxed' ? 'Little driving' : 'See a lot'}</button>)}</div>
        {t.chatStep === 'understood' && <button className="link rewrite" onClick={rewrite}>Something else is wrong? Rewrite your message</button>}
      </Sheet>}
      {sheet === 'share' && <Sheet title="Ask your friends" onClose={() => setSheet(null)} footer={<div className="row"><button className="btn ghost" onClick={() => { setCopied(true); navigator.clipboard?.writeText(location.href.split('?')[0] + '?as=zoya').catch(() => {}) }}>{copied ? <><Check size={16} /> Copied</> : 'Copy link'}</button><button className="btn grow" onClick={share}>Send to the group</button></div>}>
        <p>They'll get this message with a link.</p>
        <div className="message"><b>{wants.date ? DATES[wants.date].label : 'Three days away'}, are you in?</b><p>Add your dates, budget, food and what you'd like to do. It takes a minute, and Clara plans the rest.</p></div>
        <ul className="ticks"><li><EyeOff size={17} /> Budgets stay private, even from you</li><li><Users size={17} /> Everyone can follow the plan as it changes</li></ul>
        <p className="hint">Sending is simulated. The copied link opens Zoya's view in another tab of this browser.</p>
      </Sheet>}
      {sheet === 'self' && <SelfAnswer onClose={() => setSheet(null)} />}
    </div>
  )
}

function SelfAnswer({ onClose }: { onClose: () => void }) {
  const [limit, setLimit] = useState(() => String(getTrip().members[0].limit ?? 9000))
  const done = () => {
    const n = Number(limit.replace(/\D/g, ''))
    setTrip((x) => ({ ...x, chatStep: 'replies', members: x.members.map((m) => ({ ...m, responded: true, limit: m.id === 'zoya' && n ? n : m.limit })) }))
    onClose()
  }
  return <Sheet title="Answer for your friends" onClose={onClose} footer={<button className="btn" onClick={done}>Continue</button>}>
    <label className="lbl" htmlFor="tight">What's the tightest budget in the group?</label><div className="rupee-input"><span>₹</span><input id="tight" inputMode="numeric" value={limit} placeholder="Not sure" onChange={(e) => setLimit(e.target.value.replace(/[^\d,]/g, ''))} /></div>
    <p className="hint">Leave it empty if you don't know. I'll assume both sets of dates work, and friends can correct this later.</p></Sheet>
}

// ---------- 3. Places ----------

function Places({ failNext, onFailed }: { failNext: boolean; onFailed: () => void }) {
  const t = useTrip()
  const d = t.date ?? 'feb'
  const checks: Step[] = [
    ['Looking for places', `Found ${Object.keys(PLACES).length + SET_ASIDE.length} around Aizawl`],
    ['Checking directions and drive times', "Reiek is west and Hmuifang is south, so they don't share a day"],
    ['Checking sun and moon', `${DATES[d].moon}. ${DATES[d].stars}`],
    ['Loading stays', `Three have rooms listed for ${DATES[d].short}. I'll check with them once you pick a plan`],
    ['Checking Sunday', 'Most shops close, so Sunday stays outdoors'],
  ]
  const [step, setStep] = useState(t.places.length ? checks.length : 0)
  const [failed, setFailed] = useState(false)
  const done = step >= checks.length
  const total = Object.keys(PLACES).length + SET_ASIDE.length
  useEffect(() => { if (done) agentLog(`checked ${total} places and left out ${SET_ASIDE.length}`) }, [done, total])
  useEffect(() => {
    if (done || failed) return
    const id = window.setTimeout(() => { if (step === 3 && failNext) { setFailed(true); onFailed() } else setStep(step + 1) }, 750)
    return () => clearTimeout(id)
  }, [step, failed, done, failNext, onFailed])
  const keep = (p: PlaceId) => setTrip((x) => ({ ...x, shortlist: x.shortlist.includes(p) ? x.shortlist.filter((y) => y !== p) : [...x.shortlist, p] }))
  const ids = Object.keys(PLACES) as PlaceId[]
  const wants = (p: PlaceId) => active(t).filter((m) => m.wishes.some((w) => WISH_PLACE[w]?.includes(p))).map((m) => m.name)
  return (
    <div className="screen">
      <Top title={done ? 'Places worth the drive' : 'Working on your trip'} onBack={() => go('travel')} sub={done ? `${t.shortlist.length} kept` : undefined}
        agent={failed ? ['needs', 'I stopped. Stays didn\'t load'] : done ? ['needs', `${total} checked. Keep what you like`] : ['working', checks[step][0], step / checks.length]} />
      <div className="scroll">
        {done ? <Worked steps={checks} title="What I checked" unsure="I couldn't check weather or road conditions." /> : <Trail steps={checks} step={step} failed={failed} />}
        {failed && <div className="card error" role="alert"><b>I couldn't load stays</b><p>Your trip and everyone's details are saved. Nothing has been booked.</p></div>}
        {!done && !failed && <div className="skeletons" aria-hidden="true"><i /><i /></div>}
        {done && <>
          <MapSketch places={t.shortlist} />
          <div className="place-grid">{ids.map((p) => { const on = t.shortlist.includes(p), pl = PLACES[p]; return (
            <article key={p} className={'place ' + (on ? '' : 'off')}><Photo name={p} kind={pl.kind}><h2>{pl.name}</h2></Photo><div className="place-body"><p className="muted">{pl.distance} · {pl.visit}{pl.driveMins ? ` · ${pl.driveMins >= 60 ? pl.driveMins / 60 % 1 ? (pl.driveMins / 60).toFixed(1) : pl.driveMins / 60 : pl.driveMins}${pl.driveMins >= 60 ? ' hr' : ' min'} return` : ''}</p><p>{pl.why}</p>{pl.watch && <p className="watch">{pl.watch}</p>}{wants(p).length > 0 && <p className="asked">{andList(wants(p))} asked for this</p>}{STORIES[p] ? <StoryLine s={STORIES[p]!} /> : null}
              <div className="row spread"><details><summary>Source</summary>{pl.source}</details><button className={'keep ' + (on ? 'on' : '')} aria-pressed={on} onClick={() => keep(p)}>{on ? <><Check size={15} /> Kept</> : 'Keep'}</button></div></div></article>) })}</div>
          <section className="aside"><h2>What I left out</h2>{SET_ASIDE.map((s) => <p key={s.name}><b>{s.name}.</b> {s.reason}</p>)}</section>
        </>}
      </div>
      {failed && <div className="dock"><button className="btn" onClick={() => setFailed(false)}><RefreshCw size={16} /> Try again</button></div>}
      {done && <div className="dock">{t.shortlist.length === 0 && <p className="err">Keep at least one place to build a plan.</p>}<button className="btn" disabled={t.shortlist.length === 0} onClick={() => go('compare')}>Build plans from {t.shortlist.length} places</button></div>}
    </div>
  )
}

// ---------- 4. Compare ----------

function Compare() {
  const t = useTrip()
  const a = planFor(t, 'Scenic Escape'), b = planFor(t, 'Explore More')
  const same = a.places.length === b.places.length
  const suggest = same || t.pace === 'relaxed' || gapOf(b) > 0 ? 'Scenic Escape' : 'Explore More'
  const [pick, setPick] = useState(suggest)
  const plans = [a, b]
  const rows = wishRows(t), clash = tasteClash(t, a)
  const choose = () => setTrip((x) => log({ ...planFor(x, pick as 'Scenic Escape'), stage: 'stay' }, 'Aarav', `chose ${pick}`))
  const steps: Step[] = [
    ['Costing both plans', `${rupees(costs(a).each)} and ${rupees(costs(b).each)} each, everything included`],
    ['Adding up the driving', `About ${driveHours(a)} and ${driveHours(b)} hours`],
    ["Checking everyone's limits", [a, b].map((p) => `${p.planName} ${gapOf(p) ? `is ${rupees(gapOf(p))} over one` : 'fits everyone'}`).join('. ')],
  ]
  const step = useSteps(steps.length, 600)
  const ready = step >= steps.length
  const row = (label: string, f: (p: Trip) => string) => <div className="cmp-row"><span>{label}</span>{plans.map((p) => <b key={p.planName} className={pick === p.planName ? 'sel' : ''}>{f(p)}</b>)}</div>
  return (
    <div className="screen">
      <Top title="Two ways to do it" onBack={() => go('places')} sub="Both include travel, stay, car, food and permits"
        agent={ready ? ['needs', `I'd pick ${suggest}`] : ['working', steps[step][0], step / steps.length]} />
      {!ready ? <div className="scroll"><Trail steps={steps} step={step} /><div className="skeletons two" aria-hidden="true"><i /><i /></div></div> : <div className="scroll">
        <div className="cmp-heads" role="radiogroup" aria-label="Choose a plan">{plans.map((p, i) => { const g = gapOf(p); return (
          <button key={p.planName} role="radio" aria-checked={pick === p.planName} className={'plan-card ' + (pick === p.planName ? 'on' : '')} onClick={() => setPick(p.planName)}><Photo name={i ? 'vantawng' : 'reiek'} />{suggest === p.planName && <AiPick />}<b>{p.planName}</b><strong><Money value={costs(p).each} /></strong><small>each</small>
            {g > 0 ? <span className="mini bad"><CircleAlert size={13} /> {rupees(g)} over a limit</span> : <span className="mini good"><Check size={13} /> Fits everyone</span>}</button>) })}</div>
        <div className="cmp">
          {row('Total', (p) => rupees(costs(p).total))}{row('Driving', (p) => `About ${driveHours(p)} hr`)}{row('Stops', (p) => String(p.places.length))}{row('Longest day', (p) => (p.places.some((x) => PLACES[x].side === 'south') ? '7 hr driving' : '2 hr driving'))}{row('Stay', (p) => STAYS[p.stay].name)}{row('Travel', (p) => TRAINS[p.train].name)}
        </div>
        <p className="why"><span>Why {suggest}</span>{same ? 'You removed the southern stops, so both plans are the same.' : suggest === 'Scenic Escape' ? `You asked for little driving. This keeps the views and skips the ${driveHours(b) - driveHours(a)} extra hours to Hmuifang and Vantawng Falls.${gapOf(b) ? " It's also the one inside everyone's limit." : ''}` : 'You asked to see a lot, and it stays inside every limit.'}</p>
        {rows.length > 0 && <section><h2>What everyone asked for</h2>
          {clash && !same && <div className="settle"><p><b>{andList(clash.rest)}</b> {clash.rest.length > 1 ? 'want' : 'wants'} easy days. <b>{andList(clash.falls)}</b> {clash.falls.length > 1 ? 'want' : 'wants'} a waterfall that adds {driveHours(b) - driveHours(a)} hours of driving.</p>
            <p className="settle-how"><AgentMark size={22} /><span>{pick === 'Scenic Escape' ? <>I'd keep the days easy.{clash.stillGet.map((x) => ` ${x.name} still gets ${x.gets}.`)}{clash.leftOut.length ? ` ${andList(clash.leftOut)} would miss out, so ask them first.` : ''}</> : <>This gives {andList(clash.falls)} the waterfall, but {andList(clash.rest)} would lose the easy days.</>}</span></p></div>}
          <ul className="wish-list">{rows.map((r) => { const met = wishMet(pick === 'Scenic Escape' ? a : b, r.wish); return <li key={r.wish} className={met ? 'met' : ''}>{met ? <Check size={17} /> : <X size={17} />}<b>{WISHES[r.wish].label}</b><span>{andList(r.who)}</span></li> })}</ul></section>}
        {pick === 'Explore More' && gapOf(b) > 0 && <p className="note bad"><CircleAlert size={17} /> You can still pick this. I'll help bring it down on the next screen.</p>}
        <Worked steps={steps} />
      </div>}
      {ready && <div className="dock"><button className="btn" onClick={choose}>Choose {pick}</button></div>}
    </div>
  )
}

// ---------- 6. Someone drops out ----------

function DropOut({ id }: { id: string }) {
  const t = useTrip()
  const m = t.members.find((x) => x.id === id) ?? t.members[1]
  const left = without(t, m.id)
  const { within, closest, tried } = findOptions(left)
  const options: Proposal[] = within.length ? within : [closest]
  const [idx, setIdx] = useState(0)
  const [more, setMore] = useState(false)
  const [rooms, setRooms] = useState(false)
  const p = options[Math.min(idx, options.length - 1)]
  const stuck = costs(left).each
  const over = gapOf(left)
  const steps: Step[] = [
    ['Splitting costs again', `${rupees(stuck)} each if nothing changes`],
    ['Refitting rooms and car', `${roomText(p.next.rooms)} and a ${CARS[p.next.car].name}`],
    [`Comparing ${tried} ${tried === 1 ? 'combination' : 'combinations'}`, p.gap ? `None fit every limit. The closest is ${rupees(p.after)}` : 'Found one inside every limit that changes the least'],
  ]
  const step = useSteps(steps.length, 650)
  const ready = step >= steps.length
  const accept = () => commit({ ...p, base: t, next: { ...p.next, dropoutDone: true, stage: 'plan' }, before: costs(t).each, feedText: `approved Clara's fix after ${m.name} dropped out`, changed: [...p.changed, { key: 'people', label: '', before: '', after: '' }] }, 'Aarav')
  const max = Math.max(stuck, costs(t).each, p.after)
  return (
    <div className="screen">
      <Top title={`${m.name} can't make it`} onBack={() => setTrip((x) => ({ ...x, stage: 'plan', dropoutDone: true }))}
        agent={ready ? ['needs', p.gap ? 'Nothing fits every limit. See the closest' : 'I found a fix. Nothing changes until you say so'] : ['working', steps[step][0], step / steps.length]} />
      <div className="scroll">
        <div className="incoming"><Avatar name={m.name} /><p>“So sorry, my leave got cancelled. You all go ahead!”<small>Sample message. Nothing is booked yet, so there's no cancellation fee.</small></p></div>
        {!ready ? <Trail steps={steps} step={step} /> : <>
          <div className="bars" aria-label="Cost per person">{[['Before', costs(t).each, ''], ['If nothing changes', stuck, over ? 'bad' : ''], ['With my fix', p.after, 'good']].map(([l, v, c]) => (
            <div key={l as string} className={'bar-row ' + c}><span>{l}</span><i style={{ width: `${((v as number) / max) * 100}%` }}><b>{rupees(v as number)}</b></i></div>))}</div>
          <p className="why"><span>What happened</span>The stay and car cost the same with fewer people sharing.{over ? ` That puts the plan ${rupees(over)} over one traveller's limit.` : ''}</p>
          <h2>{p.gap ? 'The closest I can get' : 'My smallest fix'}</h2>
          <ul className="diff">{p.changed.map((r) => <li key={r.key + r.label}><span>{r.label}</span><div><s>{r.before}</s><b>{r.after}</b></div></li>)}</ul>
          <p className="same"><b>Stays the same:</b> {p.unchanged.filter((u) => !u.startsWith('All ' + active(left).length)).join(' · ')}</p>
          {p.gap > 0 && <p className="note bad"><CircleAlert size={17} /> Still {rupees(p.gap)} over one traveller's limit. You'll need to talk to the group.</p>}
          <label className="check-row room"><input type="checkbox" checked={rooms} onChange={(e) => setRooms(e.target.checked)} /><span><b>{roomText(p.next.rooms)}</b> works for this group. I can't judge who is comfortable sharing.</span></label>
          {options.length > 1 && <button className="link wide" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Hide other options' : 'See other options'}</button>}
          {more && <div className="stack">{options.map((o, i) => <button key={i} className={'option ' + (i === idx ? 'picked' : '')} onClick={() => setIdx(i)}><div className="grow">{i === 0 && <AiPick />}<b>{o.title}</b><p>{rupees(o.after)} each</p></div>{i === idx && <Check size={18} />}</button>)}</div>}
          <Worked steps={steps} />
        </>}
      </div>
      {ready && <div className="dock"><button className="btn" disabled={!rooms} onClick={accept}>{rooms ? `Update plan for ${active(left).length}` : 'Confirm the rooms first'}</button></div>}
    </div>
  )
}

// ---------- 7. Review and book ----------

function Review() {
  const t = useTrip()
  const [phase, setPhase] = useState<'idle' | 'train' | 'stay' | 'sold' | 'done'>('idle')
  const block = readyToBook(t)
  const c = costs(t)
  const waiting = active(t).filter((m) => m.role !== 'coordinator' && m.approvedVersion < t.version)
  const others = active(t).length - 1
  const ride = t.train === 'flight' ? 'flight' : 'train'
  const book = () => {
    const held = t.booking.train === 'held'
    setPhase(held ? 'stay' : 'train')
    if (!held) later(1300, () => { setTrip((x) => log({ ...x, booking: { ...x.booking, train: 'held' } }, AGENT, `held the ${x.train === 'flight' ? 'flight' : 'train'} seats`, ['train'])); setPhase('stay') })
    later(held ? 1300 : 2700, () => {
      if (t.stay === 'hillcrest') { setTrip((x) => log({ ...x, soldOut: [...x.soldOut, 'hillcrest'] }, AGENT, 'found Hillcrest Homestay sold out', ['stay'])); setPhase('sold') }
      else { setPhase('done'); later(700, () => setTrip((x) => log({ ...x, booking: { train: 'held', stay: 'held' }, stage: 'booked' }, AGENT, 'booked the trip for Aarav'))) }
    })
  }
  const sold = t.soldOut.includes(t.stay)
  const fix = sold ? findOptions(t) : null
  const p = fix ? fix.within[0] ?? fix.closest : null
  const status: [AgentState, string] = sold ? ['needs', 'Stay sold out. I found another']
    : phase === 'train' ? ['working', `Holding ${ride} seats`]
    : phase === 'stay' ? ['working', `Booking ${STAYS[t.stay].name}`]
    : phase === 'done' ? ['done', 'Everything is booked']
    : t.rechecking ? ['working', 'Asking the stay about the rooms']
    : allConfirmed(t) ? ['needs', block ? block : 'Everyone is in. Shall I book?']
    : t.askedToConfirm ? ['working', `Collecting replies, ${others - waiting.length} of ${others} in`]
    : ['needs', 'I need a yes from everyone first']
  const busy = phase === 'train' || phase === 'stay' || phase === 'done'
  return (
    <div className="screen">
      <Top title="Review and book" onBack={busy ? undefined : () => go('plan')} agent={status} />
      <div className="scroll">
        <div className="card total"><div><strong><Money value={c.each} /></strong> each</div><p>{active(t).length} friends · {DATES[t.date ?? 'feb'].short} · {rupees(c.total)} in total</p></div>
        <h2>Booked here</h2>
        <ul className="book-list">
          <li><span className="state">{t.booking.train === 'held' ? <Check size={18} className="ok-text" /> : phase === 'train' ? <LoaderCircle className="spin" size={18} /> : <i />}</span><div className="grow"><b>{TRAINS[t.train].trip}, both ways</b><p>{t.booking.train === 'held' ? "Seats held. They won't be booked twice" : `${active(t).length} seats each way, ${TRAINS[t.train].name}`}</p></div><b>{rupees(c.lines[0].total)}</b></li>
          <li className={sold ? 'bad' : ''}><span className="state">{sold ? <X size={18} className="bad-text" /> : phase === 'done' ? <Check size={18} className="ok-text" /> : phase === 'stay' ? <LoaderCircle className="spin" size={18} /> : <i />}</span><div className="grow"><b>{STAYS[t.stay].name}</b><p>{sold ? 'Sold out while booking' : `${roomText(t.rooms)}, 2 nights`}</p></div><b>{rupees(c.lines[1].total)}</b></li>
        </ul>
        {sold && p ? <section className="card error" role="alert"><b>{STAYS[t.stay].name} just sold out</b><p>Your {ride} seats are safe, so I compared {fix!.tried} {fix!.tried === 1 ? 'way' : 'ways'} to change only what's left.</p><ProposalBody p={p} />{stayStatus(t, p.next.stay).check === 'listed' && <p className="hint">{STAYS[p.next.stay].name} is listed, not confirmed. I'll ask them as soon as you switch.</p>}</section>
          : <><h2>Friends</h2><div className="card">
              <ul className="confirm-list">{active(t).map((m) => { const ok = m.role === 'coordinator' || m.approvedVersion >= t.version; return <li key={m.id} className={ok ? 'yes' : ''}><Avatar name={m.name} dim={!ok} /><span>{m.name}</span>{ok && <Check size={14} />}</li> })}</ul>
              {allConfirmed(t) ? <p className="ok-text"><Check size={16} /> Everyone is in for this version.</p> : t.askedToConfirm ? <p role="status">{others - waiting.length} of {others} friends are in. Waiting for {waiting.map((m) => m.name).join(', ')}. <button className="link" onClick={() => waiting.forEach((m) => confirmPlan(m.id))}>Use sample replies</button></p>
                : <><p>{waiting.some((m) => m.approvedVersion > 0) ? 'The plan changed, so earlier yeses no longer count.' : "Friends haven't confirmed this plan yet."} No reply never counts as a yes.</p></>}</div>
            <h2>Good to know</h2><ul className="know"><li><b>Not booked here:</b> {CARS[t.car].name} and driver, meals and permits. About {rupees((c.total - c.bookable) / active(t).length)} each, paid on the trip.</li><li><b>Carry ID.</b> Everyone from outside Mizoram needs an Inner Line Permit, issued at a counter {ride === 'flight' ? 'in Lengpui airport' : 'in Sairang station'}.</li><li><b>Not checked:</b> weather and road conditions.</li></ul></>}
      </div>
      {sold && p ? <div className="dock"><button className="btn" onClick={() => { commit({ ...p, feedText: `approved ${STAYS[p.next.stay].name} after the sell-out` }, 'Aarav'); setPhase('idle') }}>Switch to {STAYS[p.next.stay].name}</button><button className="btn ghost" onClick={() => go('plan')}>Look at the plan instead</button></div>
        : !allConfirmed(t) && !t.askedToConfirm ? <div className="dock"><button className="btn" onClick={askToConfirm}><Users size={17} /> Ask everyone to confirm</button><p className="hint center">You can book once everyone is in.</p></div>
        : <div className="dock">{block && !busy && allConfirmed(t) && <p className="err">{block}.</p>}<button className="btn" disabled={!!block || busy} onClick={book}>{busy ? <><LoaderCircle className="spin" size={18} /> {phase === 'train' ? `Holding ${ride} seats` : 'Booking the stay'}</> : <>Book for {rupees(c.bookable)}</>}</button><p className="hint center">Simulated. No payment is taken.</p></div>}
    </div>
  )
}

function Booked({ onTrips }: { onTrips: () => void }) {
  const t = useTrip()
  const c = costs(t)
  return (
    <div className="screen">
      <div className="scroll booked"><div className="booked-art"><Photo name="stars" kind="stars"><h1>Aizawl is on</h1></Photo><div className="stamp"><Check size={30} strokeWidth={3} /></div></div>
        <p className="muted booked-sum">{active(t).length} friends, {DATES[t.date ?? 'feb'].label}. <Money value={c.each} /> each. This booking is simulated.</p>
        <ul className="book-list"><li><Check size={18} className="ok-text" /><div className="grow"><b>{TRAINS[t.train].trip}s</b><p>{t.train === 'flight' ? `${DATES[t.date ?? 'feb'].days[1]}, 12:20 pm and ${DATES[t.date ?? 'feb'].days[3]}, 2:10 pm` : `${DATES[t.date ?? 'feb'].days[0]} and ${DATES[t.date ?? 'feb'].days[3]}, 7:00 pm`}</p></div></li><li><Check size={18} className="ok-text" /><div className="grow"><b>{STAYS[t.stay].name}</b><p>{roomText(t.rooms)}, 2 nights</p></div></li><li><span className="state"><i /></span><div className="grow"><b>{CARS[t.car].name} and driver</b><p>Arrange when you arrive</p></div></li><li><span className="state"><i /></span><div className="grow"><b>Inner Line Permits</b><p>Carry ID for the counter when you arrive</p></div></li></ul>
        <h2>Who did what</h2><ul className="feed long">{t.feed.filter((f) => f.pieces.length || f.who === AGENT || f.delta !== undefined || /chose|booked/.test(f.text)).slice().reverse().map((f) => <li key={f.id}><FeedWho who={f.who} text={f.text} />{f.delta !== undefined && <Delta value={f.delta} />}</li>)}</ul>
      </div>
      <div className="dock"><button className="btn" onClick={onTrips}>See it in My Trips</button></div>
    </div>
  )
}
