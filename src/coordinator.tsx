import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUp, BadgePercent, Briefcase, Check, ChevronRight, CircleAlert, CircleUser, Eye, House, LoaderCircle, MapPin, MessageCircle, Moon, Pencil, RefreshCw, Share2, Ticket, TicketCheck, Users, X, Zap } from 'lucide-react'
import { CARS, DATES, DESTS, STARTER, STAYS, TRAINS, WISHES } from './engine/data'
import { active, allConfirmed, costs, findOptions, gapOf, isAir, makeMembers, outOfReach, planFor, propose, readyToBook, roomText, rupees, stayStatus, suggest, without } from './engine/engine'
import { anySet, EMPTY, names, phrases, rangeText, sentence, toRange, understand, type Basics, type Field } from './engine/intent'
import type { AgentState, CarId, Proposal, Topic, Trip } from './engine/types'
import { Fields, Picker } from './fields'
import { AgentMark, AiPick, ReadText, Thinking, Top, Worked, useThinking, type Step } from './agent'
import { StayStep, Travel, Where } from './decide'
import { OverBudget } from './budget'
import { Places, RouteStep } from './places'
import { PlanScreen, ProposalBody } from './plan'
import { ChatBox } from './chat'
import { Ready } from './ready'
import { GroupReview } from './review'
import { Voice } from './voice'
import { AGENT, askToConfirm, commit, confirmPlan, later, getTrip, log, setTrip, shareTrip, useTrip } from './store'
import { Avatar, FeedWho, Money, Photo, Sheet, Thumb, Delta } from './ui'

const go = (stage: Trip['stage']) => setTrip((t) => ({ ...t, stage }))

export function CoordinatorApp({ openFriend, failNext, onFailed }: { openFriend: (id: string) => void; failNext: boolean; onFailed: () => void }) {
  const t = useTrip()
  const [leaver, setLeaver] = useState('kabir')
  const [sharing, setSharing] = useState(false)
  // Every visit starts on Home, even with a trip saved, so nobody lands mid-conversation.
  const [home, setHome] = useState<'home' | 'trips' | null>('home')
  if (t.stage === 'home' || home) return <Home start={home ?? 'home'} onOpen={() => { setHome(null); if (!t.prompt) go('meet') }} />
  const toHome = () => setHome('home')
  const drop = (id: string) => { setLeaver(id); go('dropout') }
  switch (t.stage) {
    case 'meet': return <Meet onBack={toHome} />
    case 'chat': return <Chat onBack={toHome} openFriend={openFriend} />
    case 'where': return <Where />
    case 'budget': return <OverBudget />
    case 'next-travel': case 'next-stay': return <Ready key={t.stage} next={t.stage === 'next-stay' ? 'stay' : 'travel'} />
    case 'travel': return <Travel />
    case 'stay': return <StayStep />
    case 'places': return <Places failNext={failNext} onFailed={onFailed} />
    case 'route': return <RouteStep />
    case 'ask-places': case 'ask-travel': case 'ask-stay': return <GroupReview key={t.stage} topic={t.stage.slice(4) as Topic} openFriend={openFriend} />
    case 'dropout': return <DropOut id={leaver} />
    case 'review': return <Review />
    case 'booked': return <Booked onTrips={() => setHome('trips')} />
    default: return <><PlanScreen viewer={t.members[0]} onBack={toHome} onLeave={drop} onShare={() => setSharing(true)} footer={
      <button className="btn" onClick={() => (t.dropoutDone || !active(t).some((m) => m.id === 'kabir') ? go('review') : drop('kabir'))}>Review and book</button>} />{sharing && <ShareSheet onClose={() => setSharing(false)} openFriend={openFriend} />}</>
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
    <button className="card resume" onClick={onOpen}><Thumb name="aizawl" /><div className="grow"><b>{t.destination ? DESTS[t.destination].name : 'Trip'} with {active(t).length - 1} friends</b><p>{t.stage === 'booked' ? 'Booked (simulated)' : t.planName ? `${rupees(costs(t).each)} each` : 'Picking up where you left off'}</p>{t.work && t.stage !== 'booked' && <p className="resume-agent"><AgentMark size={16} state={t.work.state} /> {t.work.text}</p>}</div><ChevronRight size={20} /></button>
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

const CAN: [typeof MapPin, string][] = [[MapPin, 'Find the best places, food and hotels'], [Users, 'Bring your friends in to review'], [TicketCheck, 'Book everything for you, once you say yes'], [RefreshCw, 'Fix the plan if something changes']]
const YOU: [typeof MapPin, string][] = [[MessageCircle, 'Type, tap or say your idea'], [Pencil, 'Add or remove anything']]

function Meet({ onBack }: { onBack: () => void }) {
  // Each thing Clara does lights up in turn, so the screen explains itself without being read top to bottom.
  const [lit, setLit] = useState(0)
  useEffect(() => { const id = window.setInterval(() => setLit((n) => (n + 1) % CAN.length), 1900); return () => clearInterval(id) }, [])
  const list = (rows: typeof CAN, first: number, live = false) => <ul>{rows.map(([Icon, x], i) => <li key={x} className={live && i === lit ? 'lit' : ''} style={{ animationDelay: `${0.55 + (first + i) * 0.11}s` }}><span className="meet-icon"><Icon size={20} /></span>{x}</li>)}</ul>
  return (
    <div className="screen">
      <div className="scroll meet">
        <header><button className="icon-btn" aria-label="Back" onClick={onBack}><ArrowLeft size={22} /></button><div className="meet-mark"><AgentMark size={92} state="idle" />{[0, 1, 2].map((i) => <svg key={i} className="spark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C13.4 8 16 10.6 24 12C16 13.4 13.4 16 12 24C10.6 16 8 13.4 0 12C8 10.6 10.6 8 12 0Z" /></svg>)}</div><h1><Greeting text="Hi Aarav, I'm Clara" /></h1><p>I'm an AI travel agent. I do the planning work, and you make the decisions.</p></header>
        <section><h2>What I can do</h2>{list(CAN, 0, true)}</section>
        <section><h2>What you do</h2>{list(YOU, CAN.length)}</section>
      </div>
      <div className="dock"><button className="btn" onClick={() => go('chat')}>Plan your trip with Clara</button></div>
    </div>
  )
}

/** Clara says hello one letter at a time. Screen readers get the whole line. */
const Greeting = ({ text }: { text: string }) => <span className="greeting" aria-label={text}>{text.split(' ').map((w, n, all) => <span key={n} aria-hidden="true">{[...w].map((c, i) => <i key={i} style={{ animationDelay: `${0.15 + (all.slice(0, n).join(' ').length + i) * 0.03}s` }}>{c}</i>)}{' '}</span>)}</span>

// ---------- 3. Conversation ----------

function Chat({ onBack, openFriend }: { onBack: () => void; openFriend: (id: string) => void }) {
  const t = useTrip()
  const [text, setText] = useState('')
  const [reading, setReading] = useState('')
  const [voice, setVoice] = useState(false)
  const thinking = reading !== ''
  const [problem, setProblem] = useState('')
  const [sheet, setSheet] = useState<'edit' | 'share' | null>(null)
  const [basics, setBasics] = useState<Basics>(EMPTY)
  const [field, setField] = useState<Field | null>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!getTrip().prompt) return
    // Go to the newest part, but keep the top of Clara's summary in view on short phones.
    const box = end.current?.parentElement, brief = box?.querySelector<HTMLElement>('.brief')
    if (box && brief) box.scrollTo({ top: Math.min(box.scrollHeight, brief.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 12), behavior: 'smooth' })
    else end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [t.chatStep, thinking, problem])

  const tapped = anySet(basics)
  const send = (typed: string) => {
    // Tapped answers become words, so tapping and typing are read in the same way.
    const raw = [sentence(basics), typed.trim()].filter(Boolean).join(' ')
    if (!raw) return
    const u = understand(raw)
    setProblem('')
    if (u.destination && !u.named.length) { setProblem(`I only have sample data for Aizawl, Nongjrong and Haflong in this demo, so I can't plan ${u.destination} yet.`); return }
    if (u.small) { setProblem('This demo can only plan for 4 to 8 people. Change the number and try again.'); return }
    if (!tapped && !u.named.length && !u.size && !u.days && !u.date && !u.limit && !u.wishes.length && !u.food.length && !u.been.length) { setProblem("I couldn't find any trip details in that. Tap to add them, or try something like “six of us, three days in Aizawl”."); return }
    setText('')
    const size = Math.min(8, Math.max(4, u.size ?? 6))
    setReading(raw)
    setTrip((x) => ({ ...x, prompt: raw }))
    const sure = [u.size && 'Who', u.date && 'When', /guwahati/i.test(raw) && 'From'].filter((x): x is string => !!x)
    const range = u.limit === null ? null : toRange(u.from, u.limit)
    done.current = () => { setReading(''); setTrip((x) => ({ ...x, members: makeMembers(size), date: u.date ?? 'ny', budget: range?.[1] ?? null, budgetFrom: range?.[0] ?? 5000, thought: { read: x.thought.read }, reviews: {}, wishes: u.wishes, food: u.food, been: u.been, pace: u.pace, wants: { where: u.named, sure }, chatStep: 'understood' })) }
  }

  const done = useRef(() => {})
  const read = t.prompt ? understand(t.prompt) : null
  const said = read?.limit ? (read.from ? rangeText(read.from, read.limit) : rupees(read.limit)) : ''
  const moved = read?.limit && t.budget && t.budget === toRange(read.from, read.limit)[1] && ((read.from && read.from !== t.budgetFrom) || read.limit !== t.budget)
  const fresh = !t.prompt && !problem
  const wants = t.wants, dates = DATES[t.date ?? 'ny']
  const place = wants.where.length ? names(wants.where) : 'Not decided yet'
  const facts = ([
    ['Who', `${active(t).length} people`],
    ['Where', place],
    ['When', `${dates.label}, 3 days`],
    ['From', 'Guwahati'],
    ['Budget', t.budget ? `${rangeText(t.budgetFrom, t.budget)} each` : 'No limit set'],
    ['You want', t.wishes.map((w) => WISHES[w].short).join(', ').replace(/^./, (c) => c.toUpperCase())],
    ['Food', t.food.join(', ')],
    ['Been to', t.been.map((d) => DESTS[d].name).join(', ')],
  ] as [string, string][]).filter(([, v]) => v)
  const given = (k: string) => !['Who', 'When', 'From'].includes(k) || wants.sure.includes(k)
  // Before sending, the tapped answers wait here. After that they belong to the trip.
  const editing = t.chatStep === 'understood'
  const current: Basics = editing ? { where: wants.where.length ? wants.where : 'any', date: t.date, people: active(t).length, limit: t.budget ? [t.budgetFrom, t.budget] : 'any', wishes: t.wishes.length ? t.wishes : 'any', extra: t.food.length || t.been.length ? { food: t.food, been: t.been } : null } : basics
  const saveField = (b: Partial<Basics>) => {
    if (!editing) { setProblem(''); setBasics({ ...basics, ...b }); return }
    setTrip((x) => {
      // New details mean Clara has to look again.
      const n: Trip = { ...x, thought: { read: x.thought.read }, reviews: {}, wants: { ...x.wants, sure: [...x.wants.sure] } }
      if (b.where) n.wants.where = b.where === 'any' ? [] : b.where
      if (b.date) { n.date = b.date; n.wants.sure.push('When') }
      if (b.people) { n.members = makeMembers(b.people); n.wants.sure.push('Who') }
      if (b.limit === 'any') n.budget = null
      else if (b.limit) [n.budgetFrom, n.budget] = b.limit
      if (b.wishes) n.wishes = b.wishes === 'any' ? [] : b.wishes
      if (b.extra !== undefined) { n.food = b.extra?.food ?? []; n.been = b.extra?.been ?? [] }
      return n
    })
  }
  const onlyAizawl = wants.where.length === 1 && wants.where[0] === 'aizawl'
  const rewrite = () => { setBasics(EMPTY); setText(t.prompt); setSheet(null); setTrip((x) => ({ ...x, prompt: '', chatStep: 'empty' })) }
  const next = (y: Trip): Trip['stage'] => (!onlyAizawl ? 'where' : outOfReach(y) ? 'budget' : 'places')
  const plan = () => setTrip((x) => {
    const y = x.thought.places === undefined ? planFor({ ...x, ...suggest(x) }) : x
    return x.destination === 'aizawl' ? { ...y, stage: next(y) } : log({ ...y, destination: 'aizawl', stage: next(y) }, 'Aarav', 'chose Aizawl')
  })
  const status: [AgentState, string] = thinking ? ['working', 'Reading your message']
    : problem ? ['needs', 'I need a bit more to go on']
    : t.chatStep === 'empty' ? ['idle', 'Ready when you are']
    : ['needs', 'Did I get this right?']

  return (
    <div className="screen">
      <Top title={fresh ? 'Clara' : 'Plan a trip'} onBack={fresh ? () => go('meet') : onBack} agent={fresh ? undefined : status} />
      <div className="scroll chat">
        {fresh && <div className="opener"><AgentMark size={40} state="idle" /><div className="bubble agent"><b>Where would you like to go?</b><p>Add what you know, or type or say your idea. I'll help with the rest.</p></div></div>}
        {problem && <div className="bubble agent bad" role="alert">{problem}</div>}
        {t.chatStep === 'empty' && !thinking && <Fields value={basics} onOpen={setField} />}
        {fresh && !text && !tapped && <button className="example" onClick={() => send(STARTER)}><b>Or use this example</b><span>“{STARTER}”</span></button>}
        {t.prompt && <div className="bubble me"><ReadText text={t.prompt} /></div>}
        {thinking && <Reading text={reading} onDone={() => done.current()} />}
        {editing && !thinking && <div className="agent-block">
            {t.thought.read ? <p className="thought"><AgentMark size={18} /> Thought for {t.thought.read} {t.thought.read === 1 ? 'second' : 'seconds'}</p> : null}
            <section className="brief" aria-label="What Clara understood"><header><h2>Here's what I understood</h2><button className="link" onClick={() => setSheet('edit')}><Pencil size={14} /> Edit</button></header>
              <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}{!given(k) && <small> My guess</small>}</dd></div>)}</dl></section>
            {read?.days && read.days !== 3 ? <p className="hint">You said {read.days} days. This demo only has a three-day plan, so I'm using that.</p> : null}
            {read?.otherDate ? <p className="hint">You said {read.otherDate}. This demo only has prices for {DATES.ny.label}, {DATES.jan.label} and {DATES.feb.label}, so I'm using {dates.label}.</p> : null}
            {read?.size && read.size > 8 && active(t).length === 8 ? <p className="hint">You said {read.size} people. This demo can plan for 8 at most.</p> : null}
            {moved && <p className="hint">You said {said}. Budgets here move in steps of ₹5,000, so I'm using {rangeText(t.budgetFrom, t.budget!)}. Tap Edit to change it.</p>}
            {t.date === 'jan' && t.wishes.includes('stars') ? <p className="moon"><Moon size={18} fill="currentColor" /> The moon is almost full on those dates, so you won't see many stars. {DATES.feb.label} is darker.</p> : null}
            <p><b>Next, {onlyAizawl ? 'I\'ll find the best places and food in Aizawl.' : 'I\'ll compare where you could go.'}</b> {t.shared ? 'Your friends can see it as it happens.' : 'Your friends get to review each step before it\'s final.'}</p>
          </div>}
        <div ref={end} />
      </div>
      <div className={'dock' + ((t.chatStep === 'empty' || problem) && !thinking && !voice ? ' ai' : '')}>
        {voice ? <Voice onClose={() => setVoice(false)} onDone={(x) => { setVoice(false); setProblem(''); setText((old) => [old.trim(), x].filter(Boolean).join(' ')) }} /> : (t.chatStep === 'empty' || problem) && !thinking ? <><ChatBox value={text} onChange={setText} onSend={send} placeholder={tapped ? 'Anything else?' : 'Ask Clara to plan a trip'} label="Describe your trip" sendable={!tapped} onMic={() => setVoice(true)} />{tapped && <button className="btn" onClick={() => send(text)}>Continue</button>}</>
          : !thinking ? <>{onlyAizawl && <button className="btn" onClick={plan}>Plan the trip to Aizawl</button>}
            {!onlyAizawl && <button className="btn" onClick={() => go('where')}>Compare where to go</button>}
            {t.shared ? <button className="btn ghost" onClick={() => openFriend('zoya')}>See Zoya's phone</button> : <button className="btn ghost" onClick={() => setSheet('share')}><Share2 size={17} /> Share with friends</button>}</> : <p className="hint center">Nothing is booked until you say so.</p>}
      </div>

      {field && <Picker key={field} field={field} value={current} onSave={saveField} onClose={() => setField(null)} />}
      {sheet === 'edit' && !field && <Sheet title="Edit the trip" onClose={() => setSheet(null)} footer={<button className="btn" onClick={() => setSheet(null)}>Done</button>}>
        <Fields value={current} onOpen={setField} />
        <button className="link rewrite" onClick={rewrite}>Something else is wrong? Rewrite your message</button>
      </Sheet>}
      {sheet === 'share' && <ShareSheet onClose={() => setSheet(null)} openFriend={openFriend} />}
    </div>
  )
}

/** Clara reading the message: slow enough to see what she picks up. */
function Reading({ text, onDone }: { text: string; onDone: () => void }) {
  const u = understand(text)
  const steps: Step[] = [
    ['Reading what you told me', `${text.split(/\s+/).length} words, all read`, phrases(text).filter((p) => p.hit).map((p) => p.text).slice(0, 7)],
    ['Checking your dates and budget', [u.date ? `${DATES[u.date].label} works` : 'No dates given, so I suggest some', u.limit ? `budget noted` : 'no budget set'].join(', ')],
    ['Working out what matters to you', u.wishes.length ? `You'd love ${u.wishes.map((w) => WISHES[w].short).join(' and ')}` : 'Nothing specific, so I keep it open'],
  ]
  const { step, ready, seconds, skip } = useThinking('read-' + text.length, steps.length, 1300)
  useEffect(() => { if (ready) { setTrip((x) => ({ ...x, thought: { ...x.thought, read: Math.max(1, seconds) } })); onDone() } }, [ready]) // onDone changes every render; it should run once
  return <Thinking steps={steps} step={step} seconds={seconds} onSkip={skip} />
}

/** Friends get a link and no form. They can follow the plan, review each step, or ask to help. */
function ShareSheet({ onClose, openFriend }: { onClose: () => void; openFriend: (id: string) => void }) {
  const t = useTrip()
  const [copied, setCopied] = useState(false)
  const copy = () => { setCopied(true); navigator.clipboard?.writeText(location.href.split('?')[0] + '?as=zoya').catch(() => {}) }
  if (t.shared) return <Sheet title="Shared with your friends" onClose={onClose} footer={<div className="row"><button className="btn ghost" onClick={onClose}>Done</button><button className="btn grow" onClick={() => { onClose(); openFriend('zoya') }}>See it on Zoya's phone</button></div>}>
    <ul className="replies">{active(t).slice(1).map((m) => <li key={m.id} className="yes"><Avatar name={m.name} /><b className="grow">{m.name}</b><small>Has the link</small></li>)}</ul>
    <p className="hint">Sending is simulated.</p>
  </Sheet>
  return <Sheet title="Share with friends" onClose={onClose} footer={<div className="row"><button className="btn ghost" onClick={copy}>{copied ? <><Check size={16} /> Copied</> : 'Copy link'}</button><button className="btn grow" onClick={shareTrip}>Send to the group</button></div>}>
    <p>They'll get this message with a link.</p>
    <div className="message"><b>{DATES[t.date ?? 'ny'].label}, are you in?</b><p>I'm planning our trip with Clara. Open this to see it, and tell me what you'd change.</p></div>
    <ul className="ticks"><li><Eye size={17} /> They see every change as it happens</li><li><Pencil size={17} /> They can ask to help, and you decide who edits</li></ul>
    <p className="hint">Sending is simulated. The copied link opens Zoya's view in another tab of this browser.</p>
  </Sheet>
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
  // Clara's fix, with anything the person changed by hand on top.
  const fix = options[Math.min(idx, options.length - 1)]
  const [mine, setMine] = useState<Partial<Pick<Trip, 'rooms' | 'car'>>>({})
  const [editing, setEditing] = useState<'rooms' | 'car' | null>(null)
  const edited = (mine.rooms !== undefined && roomText(mine.rooms) !== roomText(fix.next.rooms)) || (mine.car !== undefined && mine.car !== fix.next.car)
  const p = edited ? propose(left, { ...fix.next, ...mine }, fix.title, fix.reason, fix.feedText) : fix
  const change = (x: typeof mine) => { setMine({ ...mine, ...x }); if (x.rooms) setRooms(false); setEditing(null) }
  const rows = [...p.changed.filter((r) => r.label !== 'Rooms' && r.label !== 'Car').map((r) => ({ ...r, edit: undefined })),
    { key: 'stay', label: 'Rooms', before: roomText(left.rooms), after: roomText(p.next.rooms), edit: 'rooms' as const }, { key: 'car', label: 'Car', before: CARS[left.car].name, after: CARS[p.next.car].name, edit: 'car' as const }]
  const stuck = costs(left).each
  const over = gapOf(left)
  const steps: Step[] = [
    ['Splitting costs again', `${rupees(stuck)} each if nothing changes`],
    ['Refitting rooms and car', `${roomText(fix.next.rooms)} and a ${CARS[fix.next.car].name}`],
    [`Comparing ${tried} ${tried === 1 ? 'combination' : 'combinations'}`, fix.gap ? `None fit the budget. The closest is ${rupees(fix.after)}` : t.budget ? 'Found one within budget that changes the least' : 'Found the one that changes the least'],
  ]
  const { step, ready, seconds, skip } = useThinking('dropout-' + m.id, steps.length, 1500)
  const accept = () => commit({ ...p, base: t, next: { ...p.next, dropoutDone: true, stage: 'plan' }, before: costs(t).each, feedText: edited ? `changed Clara's fix and updated the plan after ${m.name} dropped out` : `approved Clara's fix after ${m.name} dropped out`, changed: [...p.changed, { key: 'people', label: '', before: '', after: '' }] }, 'Aarav')
  return (
    <div className="screen">
      <Top title={`${m.name} can't make it`} onBack={() => setTrip((x) => ({ ...x, stage: 'plan', dropoutDone: true }))}
        agent={ready ? ['needs', fix.gap ? 'Nothing fits the budget. See the closest' : edited ? (p.gap ? 'Your version is over budget' : 'Your version works too') : 'I found a fix. Shall I use it?'] : ['working', steps[step][0], step / steps.length]} />
      <div className="scroll">
        <div className="incoming"><Avatar name={m.name} /><p>“So sorry, my leave got cancelled. You all go ahead!”<small>Sample message. Nothing is booked yet, so there's no cancellation fee.</small></p></div>
        {!ready ? <Thinking steps={steps} step={step} seconds={seconds} onSkip={skip} /> : <>
          <table className="rise"><caption>Cost for each person</caption>
            <tbody>{([['Before', costs(t).each], ['If nothing changes', stuck], [edited ? 'With your changes' : 'With my fix', p.after]] as const).map(([l, v], i) => <tr key={l}><th scope="row">{l}</th><td className={i === 2 && !p.gap && v < stuck ? 'good' : undefined}>{rupees(v)}</td></tr>)}</tbody></table>
          <p className="why"><span>What happened</span>The stay and car cost the same with fewer people sharing.{over ? ` That puts the plan ${rupees(over)} over your budget.` : ''}</p>
          <div className="row spread"><h2>{edited ? 'Your version' : fix.gap ? 'The closest I can get' : 'My smallest fix'}</h2>{edited && <button className="link" onClick={() => { setMine({}); setRooms(false) }}>Use Clara's fix</button>}</div>
          <ul className="diff can-edit">{rows.map((r) => <li key={r.key + r.label}><span>{r.label}</span><div>{r.before !== r.after && <s>{r.before}</s>}<b>{r.after}</b></div>{r.edit && <button className="link" aria-label={`Edit ${r.label.toLowerCase()}`} onClick={() => setEditing(r.edit)}><Pencil size={14} /> Edit</button>}</li>)}</ul>
          <p className="same"><b>Stays the same:</b> {p.unchanged.filter((u) => !u.startsWith('All ' + active(left).length) && !u.startsWith('Rooms:') && u !== CARS[p.next.car].name).join(' · ')}</p>
          {p.gap > 0 && <p className="note bad"><CircleAlert size={17} /> {edited ? `This is ${rupees(p.gap)} over your budget.` : `Still ${rupees(p.gap)} over your budget. You could raise it, or talk to the group.`}</p>}
          <label className="check-row room"><input type="checkbox" checked={rooms} onChange={(e) => setRooms(e.target.checked)} /><span><b>{roomText(p.next.rooms)}</b> works for this group. I can't judge who is comfortable sharing.</span></label>
          {options.length > 1 && <button className="link wide" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Hide other options' : 'See other options'}</button>}
          {more && <div className="stack">{options.map((o, i) => <button key={i} className={'option ' + (i === idx ? 'picked' : '')} onClick={() => { setIdx(i); setMine({}); setRooms(false) }}><div className="grow">{i === 0 && <AiPick />}<b>{o.title}</b><p>{rupees(o.after)} each</p></div>{i === idx && <Check size={18} />}</button>)}</div>}
          <Worked steps={steps} seconds={t.thought['dropout-' + m.id]} />
        </>}
      </div>
      {ready && <div className="dock"><button className="btn" disabled={!rooms} onClick={accept}>{rooms ? `Update plan for ${active(left).length}` : 'Confirm the rooms first'}</button></div>}
      {editing === 'rooms' && <RoomsSheet t={p.next} pick={fix.next.rooms} onSave={(r) => change({ rooms: r })} onClose={() => setEditing(null)} />}
      {editing === 'car' && <CarSheet t={p.next} pick={fix.next.car} onSave={(car) => change({ car })} onClose={() => setEditing(null)} />}
    </div>
  )
}

const PriceNow = ({ t }: { t: Trip }) => <p className="price-now"><b><Money value={costs(t).each} /></b> each{t.budget ? gapOf(t) ? <span className="bad-text">, {rupees(gapOf(t))} over budget</span> : <span className="good">, within budget</span> : null}</p>

/** Any mix of rooms the stay has, as long as everyone gets a bed. The price follows along. */
function RoomsSheet({ t, pick, onSave, onClose }: { t: Trip; pick: Trip['rooms']; onSave: (r: Trip['rooms']) => void; onClose: () => void }) {
  const [r, setR] = useState(t.rooms)
  const n = active(t).length, s = STAYS[t.stay], beds = r.doubles * 2 + r.triples * 3, short = n - beds
  const row = (k: 'doubles' | 'triples', name: string, holds: number, max: number) => (
    <div className="room-row"><div className="grow"><b>{name}</b><small>Sleeps {holds} · {max} available</small></div>
      <div className="stepper"><button aria-label={`One ${name.toLowerCase()} less`} disabled={r[k] === 0} onClick={() => setR({ ...r, [k]: r[k] - 1 })}>−</button><b>{r[k]}</b><button aria-label={`One ${name.toLowerCase()} more`} disabled={r[k] >= max || r.doubles + r.triples >= n} onClick={() => setR({ ...r, [k]: r[k] + 1 })}>+</button></div></div>)
  return <Sheet title="Edit rooms" onClose={onClose} footer={<button className="btn" disabled={short > 0} onClick={() => onSave(r)}>{short > 0 ? 'Add a bed first' : 'Use these rooms'}</button>}>
    <p className="hint">{s.name}, for {n} friends. I suggest {roomText(pick)}.</p>
    <div className="room-rows">{row('doubles', 'Double room', 2, s.doubles)}{row('triples', 'Triple room', 3, s.triples)}</div>
    {short > 0 ? <p className="err" role="status">{short} {short === 1 ? 'friend has' : 'friends have'} no bed yet.</p> : <><p className="good" role="status"><Check size={16} /> Beds for all {n} of you</p><PriceNow t={{ ...t, rooms: r }} /></>}
  </Sheet>
}

function CarSheet({ t, pick, onSave, onClose }: { t: Trip; pick: CarId; onSave: (c: CarId) => void; onClose: () => void }) {
  const n = active(t).length, now = costs(t).each
  return <Sheet title="Edit the car" onClose={onClose}>
    <div className="stack">{(Object.keys(CARS) as CarId[]).map((c) => { const small = CARS[c].seats < n; return (
      <button key={c} className={'option ' + (c === t.car ? 'picked' : '')} disabled={small} onClick={() => onSave(c)}><div className="grow">{c === pick && <AiPick />}<b>{CARS[c].name}</b><p>Seats {CARS[c].seats}, plus the driver</p></div><div className="right">{small ? `Too small for ${n}` : c === t.car ? 'Your pick' : <Delta value={costs({ ...t, car: c }).each - now} />}</div></button>) })}</div>
    <PriceNow t={t} /><p className="hint">Sample prices. The car is arranged when you arrive.</p>
  </Sheet>
}

// ---------- 7. Review and book ----------

function Review() {
  const t = useTrip()
  const [phase, setPhase] = useState<'idle' | 'train' | 'stay' | 'sold' | 'done'>('idle')
  const block = readyToBook(t)
  const c = costs(t)
  const waiting = active(t).filter((m) => m.role !== 'coordinator' && m.approvedVersion < t.version)
  const others = active(t).length - 1
  const ride = isAir(t.train) ? 'flight' : 'train'
  const book = () => {
    const held = t.booking.train === 'held'
    setPhase(held ? 'stay' : 'train')
    if (!held) later(1300, () => { setTrip((x) => log({ ...x, booking: { ...x.booking, train: 'held' } }, AGENT, `held the ${isAir(x.train) ? 'flight' : 'train'} seats`, ['train'])); setPhase('stay') })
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
        <div className="total"><div><strong><Money value={c.each} /></strong> each</div><p>{active(t).length} friends · {DATES[t.date ?? 'ny'].short} · {rupees(c.total)} in total</p></div>
        <h2>Booked here</h2>
        <ul className="book-list">
          <li><span className="state">{t.booking.train === 'held' ? <Check size={18} className="ok-text" /> : phase === 'train' ? <LoaderCircle className="spin" size={18} /> : <i />}</span><div className="grow"><b>{TRAINS[t.train].trip}, both ways</b><p className={t.booking.train === 'held' ? 'good' : undefined}>{t.booking.train === 'held' ? "Seats held. They won't be booked twice" : `${active(t).length} seats each way, ${TRAINS[t.train].name}`}</p></div><b>{rupees(c.lines[0].total)}</b></li>
          <li className={sold ? 'bad' : ''}><span className="state">{sold ? <X size={18} className="bad-text" /> : phase === 'done' ? <Check size={18} className="ok-text" /> : phase === 'stay' ? <LoaderCircle className="spin" size={18} /> : <i />}</span><div className="grow"><b>{STAYS[t.stay].name}</b><p>{sold ? 'Sold out while booking' : `${roomText(t.rooms)}, 2 nights`}</p></div><b>{rupees(c.lines[1].total)}</b></li>
        </ul>
        {sold && p ? <section className="card error" role="alert"><b>{STAYS[t.stay].name} just sold out</b><p>Your {ride} seats are safe, so I compared {fix!.tried} {fix!.tried === 1 ? 'way' : 'ways'} to change only what's left.</p><ProposalBody p={p} />{stayStatus(t, p.next.stay).check === 'listed' && <p className="hint">{STAYS[p.next.stay].name} is listed, not confirmed. I'll ask them as soon as you switch.</p>}</section>
          : <><h2>Friends</h2><div className="card">
              <ul className="confirm-list">{active(t).map((m) => { const ok = m.role === 'coordinator' || m.approvedVersion >= t.version; return <li key={m.id} className={ok ? 'yes' : ''}><Avatar name={m.name} dim={!ok} /><span>{m.name}</span>{ok && <Check size={14} />}</li> })}</ul>
              {allConfirmed(t) ? <p className="ok-text"><Check size={16} /> Everyone is in for this version.</p> : t.askedToConfirm ? <p role="status">{others - waiting.length} of {others} friends are in. Waiting for {waiting.map((m) => m.name).join(', ')}. <button className="link" onClick={() => waiting.forEach((m) => confirmPlan(m.id))}>Use sample replies</button></p>
                : <><p>{waiting.some((m) => m.approvedVersion > 0) ? 'The plan changed, so earlier yeses no longer count.' : "Friends haven't confirmed this plan yet."} I won't count silence as a yes.</p></>}</div>
            <h2>Good to know</h2><ul className="know"><li><b>Not booked here:</b> {CARS[t.car].name} and driver, meals and permits. About {rupees((c.total - c.bookable) / active(t).length)} each, paid on the trip.</li><li><b>Carry ID.</b> Everyone from outside Mizoram needs an Inner Line Permit, issued at a counter {ride === 'flight' ? 'in Lengpui airport' : 'in Sairang station'}.</li><li><b>Not checked:</b> weather and road conditions.</li></ul></>}
      </div>
      {sold && p ? <div className="dock"><button className="btn" onClick={() => { commit({ ...p, feedText: `approved ${STAYS[p.next.stay].name} after the sell-out` }, 'Aarav'); setPhase('idle') }}>Switch to {STAYS[p.next.stay].name}</button><button className="btn ghost" onClick={() => go('plan')}>Look at the plan instead</button></div>
        : !allConfirmed(t) && !t.askedToConfirm ? <div className="dock"><button className="btn" onClick={askToConfirm}><Users size={17} /> Ask everyone to confirm</button><p className="hint center">You can book once everyone is in.</p></div>
        : <div className="dock">{block && !busy && allConfirmed(t) && <p className="err">{block}.</p>}<button className="btn" disabled={!!block || busy} onClick={book}>{busy ? <><LoaderCircle className="spin" size={18} /> {phase === 'train' ? `Holding ${ride} seats` : 'Booking the stay'}</> : <>Let Clara book it for {rupees(c.bookable)}</>}</button><p className="hint center">Simulated. No payment is taken.</p></div>}
    </div>
  )
}

function Booked({ onTrips }: { onTrips: () => void }) {
  const t = useTrip()
  const c = costs(t)
  return (
    <div className="screen">
      <div className="scroll booked"><div className="booked-art"><Photo name="stars" kind="stars"><h1>Aizawl is on</h1></Photo><div className="stamp"><Check size={30} strokeWidth={3} /></div></div>
        <p className="muted booked-sum">{active(t).length} friends, {DATES[t.date ?? 'ny'].label}. <Money value={c.each} /> each. This booking is simulated.</p>
        <ul className="book-list"><li><Check size={18} className="ok-text" /><div className="grow"><b>{TRAINS[t.train].trip}s</b><p>{isAir(t.train) ? `${DATES[t.date ?? 'ny'].days[1]}, ${TRAINS[t.train].times.split(' to ')[0]} and ${DATES[t.date ?? 'ny'].days[3]}, 2:10 pm` : `${DATES[t.date ?? 'ny'].days[0]} and ${DATES[t.date ?? 'ny'].days[3]}, 7:00 pm`}</p></div></li><li><Check size={18} className="ok-text" /><div className="grow"><b>{STAYS[t.stay].name}</b><p>{roomText(t.rooms)}, 2 nights</p></div></li><li><span className="state"><i /></span><div className="grow"><b>{CARS[t.car].name} and driver</b><p>Arrange when you arrive</p></div></li><li><span className="state"><i /></span><div className="grow"><b>Inner Line Permits</b><p>Carry ID for the counter when you arrive</p></div></li></ul>
        <h2>Who did what</h2><ul className="feed long">{t.feed.filter((f) => f.pieces.length || f.who === AGENT || f.delta !== undefined || /chose|booked/.test(f.text)).slice().reverse().map((f) => <li key={f.id}><FeedWho who={f.who} text={f.text} />{f.delta !== undefined && <Delta value={f.delta} />}</li>)}</ul>
      </div>
      <div className="dock"><button className="btn" onClick={onTrips}>See it in My Trips</button></div>
    </div>
  )
}
