import { useState, type ReactNode } from 'react'
import { CalendarDays, Check, ChevronRight, CircleHelp, Heart, MapPin, Utensils, Users, Wallet } from 'lucide-react'
import { DATES, DESTS, WISHES } from './engine/data'
import { andList, rupees } from './engine/engine'
import { names, rangeText, STEP, type Basics, type Field, type Range } from './engine/intent'
import type { DateId, DestId, Wish } from './engine/types'
import { Sheet, Thumb } from './ui'

const ROWS: [Field, string, typeof MapPin][] = [['where', 'Where', MapPin], ['date', 'When', CalendarDays], ['people', 'People', Users], ['limit', 'Budget each', Wallet], ['wishes', "You'd love", Heart], ['extra', 'Food, past trips', Utensils]]

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

function shown(b: Basics, f: Field) {
  if (b[f] === null) return null
  if (f === 'where') return b.where === 'any' ? 'Not sure yet' : names(b.where as DestId[])
  if (f === 'date') return DATES[b.date!].label
  if (f === 'wishes') return b.wishes === 'any' || !b.wishes?.length ? 'No preference' : cap(b.wishes.map((w) => WISHES[w].short).join(', '))
  if (f === 'extra') return [...b.extra!.food, ...(b.extra!.been.length ? [`been to ${andList(b.extra!.been.map((d) => DESTS[d].name))}`] : [])].join(', ') || null
  if (f === 'people') return `${b.people}, including you`
  return b.limit === 'any' ? 'No fixed budget' : rangeText(...(b.limit as Range))
}

export const Fields = ({ value, onOpen }: { value: Basics; onOpen: (f: Field) => void }) => (
  <div className="fields">{ROWS.map(([f, label, Icon]) => { const v = shown(value, f); return (
    <button type="button" key={f} className={v ? 'set' : ''} onClick={() => onOpen(f)}><Icon size={20} /><span>{label}</span><b>{v ?? 'Add'}</b><ChevronRight size={17} /></button>) })}</div>
)

export function Picker({ field, value, onSave, onClose }: { field: Field; value: Basics; onSave: (b: Partial<Basics>) => void; onClose: () => void }) {
  const save = (b: Partial<Basics>) => { onSave(b); onClose() }
  if (field === 'where') return <WherePicker value={value.where} save={(where) => save({ where })} onClose={onClose} />
  if (field === 'date') return <DatePicker value={value.date} save={(date) => save({ date })} onClose={onClose} />
  if (field === 'people') return <PeoplePicker value={value.people} save={(people) => save({ people })} onClose={onClose} />
  if (field === 'wishes') return <WishPicker value={value.wishes} save={(wishes) => save({ wishes })} onClose={onClose} />
  if (field === 'extra') return <ExtraPicker value={value.extra} save={(extra) => save({ extra })} onClose={onClose} />
  return <BudgetPicker value={value.limit} save={(limit) => save({ limit })} onClose={onClose} />
}

const Done = ({ disabled, onClick }: { disabled?: boolean; onClick: () => void }) => <button className="btn" disabled={disabled} onClick={onClick}>Done</button>
const Row = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => <button type="button" className={'option ' + (on ? 'picked' : '')} aria-pressed={on} onClick={onClick}>{children}{on && <Check size={20} />}</button>

function WherePicker({ value, save, onClose }: { value: Basics['where']; save: (v: DestId[] | 'any') => void; onClose: () => void }) {
  const [v, setV] = useState<DestId[] | 'any'>(value ?? [])
  const list = v === 'any' ? [] : v
  return <Sheet title="Where would you like to go?" onClose={onClose} footer={<Done disabled={v !== 'any' && !v.length} onClick={() => save(v)} />}>
    <div className="stack">
      <Row on={v === 'any'} onClick={() => setV('any')}><span className="row-icon"><CircleHelp size={22} /></span><div className="grow"><b>Not sure yet</b><p>I'll compare places for you</p></div></Row>
      {(Object.keys(DESTS) as DestId[]).map((d) => <Row key={d} on={list.includes(d)} onClick={() => setV(list.includes(d) ? list.filter((x) => x !== d) : [...list, d])}><Thumb name={d} /><div className="grow"><b>{DESTS[d].name}</b><p>{DESTS[d].state} · {DESTS[d].journey}</p></div></Row>)}
    </div>
    <p className="hint">Pick more than one if you're torn. This demo can compare all three, but only has a full plan for Aizawl.</p>
  </Sheet>
}

const MONTHS: { name: string; /** Blank cells before the 1st, weeks starting on Monday. */ blanks: number; days: number; trips: [id: DateId, from: number][] }[] = [
  { name: 'January 2027', blanks: 4, days: 31, trips: [['ny', 1], ['jan', 23]] },
  { name: 'February 2027', blanks: 0, days: 28, trips: [['feb', 5]] },
]
const TRIPS = MONTHS.flatMap((m) => m.trips.map(([id]) => id))

function DatePicker({ value, save, onClose }: { value: Basics['date']; save: (v: DateId) => void; onClose: () => void }) {
  const [v, setV] = useState(value)
  return <Sheet title="When do you want to go?" onClose={onClose} footer={<button className="btn" disabled={!v} onClick={() => v && save(v)}>{v ? `Use ${DATES[v].label}` : 'Pick your dates'}</button>}>
    <p className="hint">This demo only has prices for three trips, three days each.</p>
    <div className="chips">{TRIPS.map((id) => <button type="button" key={id} className={'chip ' + (v === id ? 'on' : '')} aria-pressed={v === id} onClick={() => setV(id)}>{DATES[id].label}{id === 'ny' ? ', New Year' : ''}</button>)}</div>
    {MONTHS.map((m) => <section key={m.name} className="month"><h3>{m.name}</h3>
      <div className="cal">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <small key={i} aria-hidden="true">{d}</small>)}
        {Array.from({ length: m.days }, (_, i) => i + 1).map((n) => { const trip = m.trips.find(([, from]) => n >= from && n < from + 3), style = n === 1 ? { gridColumnStart: m.blanks + 1 } : undefined
          if (!trip) return <i key={n} style={style}>{n}</i>
          const [id, from] = trip, on = v === id
          return <button type="button" key={n} style={style} className={'open' + (on ? ' on' : '') + (n === from ? ' first' : '') + (n === from + 2 ? ' last' : '')} aria-pressed={on} aria-label={`${n} ${m.name}, part of ${DATES[id].label}`} onClick={() => setV(id)}>{n}</button> })}</div></section>)}
  </Sheet>
}

function PeoplePicker({ value, save, onClose }: { value: number | null; save: (v: number) => void; onClose: () => void }) {
  const [n, setN] = useState(value ?? 6)
  return <Sheet title="How many of you?" onClose={onClose} footer={<Done onClick={() => save(n)} />}>
    <div className="row spread"><b>People, including you</b><div className="stepper"><button aria-label="One fewer" disabled={n <= 4} onClick={() => setN(n - 1)}>−</button><b aria-live="polite">{n}</b><button aria-label="One more" disabled={n >= 8} onClick={() => setN(n + 1)}>+</button></div></div>
    <p className="hint">This demo can plan for 4 to 8 people.</p>
  </Sheet>
}

const LOW = STEP, HIGH = 6 * STEP

function BudgetPicker({ value, save, onClose }: { value: Basics['limit']; save: (v: Range | 'any') => void; onClose: () => void }) {
  const [[from, to], setV] = useState<Range>(Array.isArray(value) ? value : [LOW, 2 * STEP])
  const top = Math.max(HIGH, to), at = (n: number) => `${((n - LOW) / (top - LOW)) * 100}%`
  return <Sheet title="What's your budget?" onClose={onClose} footer={<div className="row"><button className="btn ghost" onClick={() => save('any')}>No fixed budget</button><button className="btn grow" onClick={() => save([from, to])}>Done</button></div>}>
    <p>For each person, everything included.</p>
    <div className="range-ends"><div><small>From</small><b>{rupees(from)}</b></div><i /><div><small>To</small><b>{rupees(to)}</b></div></div>
    <div className="range"><span className="range-fill" style={{ left: at(from), right: `calc(100% - ${at(to)})` }} />
      {Array.from({ length: (top - LOW) / STEP + 1 }, (_, i) => LOW + i * STEP).map((n) => <i key={n} style={{ left: at(n) }} className={n >= from && n <= to ? 'in' : ''} />)}
      <input type="range" aria-label="Budget from" min={LOW} max={top} step={STEP} value={from} aria-valuetext={rupees(from)} onChange={(e) => setV([Math.min(Number(e.target.value), to - STEP), to])} />
      <input type="range" aria-label="Budget to" min={LOW} max={top} step={STEP} value={to} aria-valuetext={rupees(to)} onChange={(e) => setV([from, Math.max(Number(e.target.value), from + STEP)])} /></div>
    <div className="range-scale"><small>{rupees(LOW)}</small><small>{rupees(top)}</small></div>
    <p className="step-note">You can change it in steps of <b>{rupees(STEP)}</b>.</p>
    <p className="hint">I'll keep the plan under the higher amount, and tell you when something goes over.</p>
  </Sheet>
}

const flip = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x])
const Chip = ({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) => <button type="button" className={'chip ' + (on ? 'on' : '')} aria-pressed={on} disabled={disabled} onClick={onClick}>{children}</button>

function WishPicker({ value, save, onClose }: { value: Basics['wishes']; save: (v: Wish[] | 'any') => void; onClose: () => void }) {
  const [v, setV] = useState<Wish[]>(Array.isArray(value) ? value : [])
  return <Sheet title="What would make it a good trip?" onClose={onClose} footer={<Done onClick={() => save(v.length ? v : 'any')} />}>
    <div className="chips big">{(Object.keys(WISHES) as Wish[]).map((w) => <Chip key={w} on={v.includes(w)} disabled={v.length >= 2 && !v.includes(w)} onClick={() => setV(flip(v, w))}>{WISHES[w].label}</Chip>)}</div>
    <p className="hint">Pick up to two. If one doesn't fit the plan, I'll tell you why.</p>
  </Sheet>
}

function ExtraPicker({ value, save, onClose }: { value: Basics['extra']; save: (v: { food: string[]; been: DestId[] } | null) => void; onClose: () => void }) {
  const [food, setFood] = useState(value?.food ?? [])
  const [been, setBeen] = useState(value?.been ?? [])
  return <Sheet title="Food and past trips" onClose={onClose} footer={<Done onClick={() => save(food.length || been.length ? { food, been } : null)} />}>
    <fieldset><legend>Does anyone need special food?</legend><div className="chips">{['Vegetarian', 'Jain', 'Halal'].map((f) => <Chip key={f} on={food.includes(f)} onClick={() => setFood(flip(food, f))}>{f}</Chip>)}</div></fieldset>
    <fieldset><legend>Has anyone been to these already?</legend><div className="chips">{(Object.keys(DESTS) as DestId[]).map((d) => <Chip key={d} on={been.includes(d)} onClick={() => setBeen(flip(been, d))}>{DESTS[d].name}</Chip>)}</div></fieldset>
  </Sheet>
}
