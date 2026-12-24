import { useEffect, useMemo, useState } from 'react'
import { Check, Coffee, ExternalLink, Plus, RefreshCw, Users, Utensils, X } from 'lucide-react'
import { DATES, EATS, FITS, PLACES, SET_ASIDE, STORIES, WISHES } from './engine/data'
import { active, costs, itinerary, nameOf, rupees, suggest, toggle } from './engine/engine'
import type { EatId, PlaceId, Trip, Wish } from './engine/types'
import { AgentMark, Thinking, Top, Worked, useThinking, type Step } from './agent'
import { agentLog, askFriends, log, setTrip, useTrip } from './store'
import { MapSketch, Photo, Sheet, StoryLine, Thumb } from './ui'

const go = (stage: Trip['stage']) => setTrip((t) => ({ ...t, stage }))

/** Which places answer which wish. */
const WISH_PLACE: Partial<Record<Wish, PlaceId[]>> = { views: ['sunrise', 'durtlang'], stars: ['stars'], trek: ['reiek'], falls: ['vantawng'], culture: ['temple'] }
const askedFor = (t: Trip, p: PlaceId) => t.wishes.find((w) => WISH_PLACE[w]?.includes(p))
const isEat = (id: PlaceId | EatId): id is EatId => id in EATS

/** Any change here means friends have not seen this version yet. */
export const change = (id: PlaceId | EatId) => setTrip((t) => {
  const next = toggle(t, id), on = [...next.places, ...next.eats].includes(id)
  return log({ ...next, reviews: { ...t.reviews, places: undefined } }, 'Aarav', `${on ? 'added' : 'removed'} ${nameOf(id)}`, [id])
})

const hours = (mins: number) => (mins >= 60 ? `${Math.round(mins / 6) / 10} hr` : `${mins} min`)

const Toggle = ({ on, name, disabled, onClick }: { on: boolean; name: string; disabled?: boolean; onClick: () => void }) =>
  <button className={'keep ' + (on ? 'on' : '')} aria-pressed={on} aria-label={`${on ? 'Remove' : 'Add'} ${name}`} disabled={disabled} onClick={onClick}>{on ? <><X size={15} /> Remove</> : <><Plus size={15} /> Add</>}</button>

/** How much three days can hold, against how much is chosen. */
function Fit({ t }: { t: Trip }) {
  const row = (label: string, n: number, max: number) => <div className={n > max ? 'over' : ''}><span>{label}</span><i>{Array.from({ length: Math.max(n, max) }, (_, i) => <s key={i} className={i < n ? (i < max ? 'on' : 'extra') : ''} />)}</i><b>{n} of {max}</b></div>
  return <div className="fit" aria-live="polite">{row('Places', t.places.length, FITS.places)}{row('Food stops', t.eats.length, FITS.eats)}</div>
}
const overBy = (t: Trip) => Math.max(0, t.places.length - FITS.places) + Math.max(0, t.eats.length - FITS.eats)

function PlaceCard({ t, id }: { t: Trip; id: PlaceId }) {
  const p = PLACES[id], on = t.places.includes(id), wish = askedFor(t, id)
  return (
    <article className={'place ' + (on ? '' : 'off')}><Photo name={id} kind={p.kind}><h2>{p.name}</h2></Photo>
      <div className="place-body">
        <p className="muted">{p.distance} · {p.visit}{p.driveMins ? ` · ${hours(p.driveMins)} return drive` : ''}</p>
        <div className="reason"><AgentMark size={20} /><div>{wish && <b>You asked for {WISHES[wish].short}. </b>}{p.why}</div></div>
        {STORIES[id]?.map((s) => <StoryLine key={s.url} s={s} />)}
        {p.watch && <p className="watch">{p.watch}</p>}
        <div className="row spread"><details><summary>Source</summary>{p.source}</details><Toggle on={on} name={p.name} onClick={() => change(id)} /></div>
      </div></article>
  )
}

function EatCard({ t, id }: { t: Trip; id: EatId }) {
  const e = EATS[id], on = t.eats.includes(id), blocked = !on && !!e.near && !t.places.includes(e.near)
  const Icon = id === 'cafe1964' || id === 'onlyplace' ? Coffee : Utensils
  return (
    <article className={'place eat ' + (on ? '' : 'off')}><div className="place-body">
      <div className="eat-top"><span className="row-icon"><Icon size={21} /></span><div className="grow"><h2>{e.name}</h2><p className="muted">{e.what} · about {rupees(e.cost)} each</p></div></div>
      <div className="reason"><AgentMark size={20} /><div>{e.why}</div></div>
      {e.stories.map((s) => <StoryLine key={s.url} s={s} />)}
      {e.watch && <p className="watch">{e.watch}{t.food.length && e.watch.includes('vegetarian') ? '. Some of you need one' : ''}</p>}
      <div className="row spread"><small>{blocked ? `Add ${PLACES[e.near!].name} first` : 'Sample price'}</small><Toggle on={on} name={e.name} disabled={blocked} onClick={() => change(id)} /></div>
    </div></article>
  )
}

/** Everything not picked, kept short so the picks stay the main thing. */
function MoreRow({ t, id }: { t: Trip; id: PlaceId | EatId }) {
  const e = isEat(id) ? EATS[id] : null, p = isEat(id) ? null : PLACES[id], on = [...t.places, ...t.eats].includes(id)
  const blocked = !on && !!e?.near && !t.places.includes(e.near), story = (e ? e.stories : p && STORIES[id as PlaceId])?.[0]
  return (
    <article className="more-row">{p ? <Thumb name={id} /> : <span className="row-icon"><Utensils size={21} /></span>}
      <div className="grow"><b>{nameOf(id)}</b><small>{e ? `${e.what} · about ${rupees(e.cost)} each` : `${p!.distance} · ${hours(p!.driveMins)} return drive`}</small><p>{(e ?? p)!.why}{(e ?? p)!.watch ? ` ${(e ?? p)!.watch}.` : ''}</p>
        {story && <a href={story.url} target="_blank" rel="noreferrer">{story.site} <ExternalLink size={12} /></a>}</div>
      <Toggle on={on} name={nameOf(id)} disabled={blocked} onClick={() => change(id)} /></article>
  )
}

export function Places({ failNext, onFailed }: { failNext: boolean; onFailed: () => void }) {
  const t = useTrip()
  const d = DATES[t.date ?? 'ny'], ids = Object.keys(PLACES) as PlaceId[], eats = Object.keys(EATS) as EatId[]
  const total = ids.length + eats.length + SET_ASIDE.length
  const [mine] = useState(() => suggest(t))
  const steps: Step[] = [
    ['Looking around Aizawl', `Found ${total} places and restaurants`, ['Reiek Tlang', 'Durtlang hills', "Solomon's Temple", 'Vantawng Falls']],
    ['Reading what travellers wrote', 'Five travel blogs. Links are on the cards', ['aravindgundumane.com', 'rootsandleisure.com', 'stampedmoments.com', 'rangersofmountains.com', 'escapetolandscapes.com']],
    ['Checking sun, moon and Sunday', `${d.moon}. Most shops close on Sunday`, [d.moon, `Sunset ${d.sunset}`, 'Sunday closures']],
    ['Measuring the drives', "Reiek is west and Hmuifang is south, so they don't share a day", ['29 km west', '50 km south']],
    ['Working out what fits', `Three days hold about ${FITS.places} places and ${FITS.eats} food stops`, [d.days[1], d.days[2], d.days[3]]],
  ]
  const fail = useMemo(() => ({ at: 3, now: failNext, onFail: onFailed }), [failNext, onFailed])
  const { step, ready, failed, seconds, skip, retry } = useThinking('places', steps.length, 1700, fail)
  useEffect(() => { if (ready) agentLog(`compared ${total} places and restaurants`) }, [ready, total])
  const more = overBy(t), none = t.places.length === 0
  const day = (n: number, text: string) => <li><b>{d.days[n].slice(0, 3)}</b><span>{text}</span></li>
  return (
    <div className="screen">
      <Top title={ready ? 'Places and food for you' : 'Planning Aizawl'} onBack={() => go(t.wants.where.length === 1 && t.wants.where[0] === 'aizawl' ? 'chat' : 'where')}
        agent={!ready ? undefined : ['needs', 'My best picks. Add or remove any']} />
      <div className="scroll">
        {!ready && <Thinking steps={steps} step={step} seconds={seconds} failed={failed} onSkip={skip} />}
        {failed && <div className="card error" role="alert"><b>I couldn't load the drive times</b><p>Your trip is saved, and nothing has been booked.</p></div>}
        {!ready && !failed && <div className="skeletons" aria-hidden="true"><i /><i /></div>}
        {ready && <>
          <section className="fits"><h2>What fits in three days</h2><p>About <b>{FITS.places} places</b> and <b>{FITS.eats} food stops</b>, without rushing.</p>
            <ol>{day(1, 'Two stops close by, then stars')}{day(2, `One big trip, like ${mine.places.includes('reiek') ? 'Reiek' : 'Vantawng Falls'}`)}{day(3, 'A slow morning before you leave')}</ol></section>
          <Worked steps={steps} seconds={t.thought.places} unsure="I couldn't check weather or road conditions." />
          <h2>My picks for you</h2>
          <div className="place-grid">{mine.places.map((p) => <PlaceCard key={p} t={t} id={p} />)}</div>
          <h2>Where to eat</h2>
          <div className="place-grid">{mine.eats.map((e) => <EatCard key={e} t={t} id={e} />)}</div>
          <h2>More you could add</h2>
          <div className="more-list">{[...ids.filter((p) => !mine.places.includes(p)), ...eats.filter((e) => !mine.eats.includes(e))].map((id) => <MoreRow key={id} t={t} id={id} />)}</div>
          <section className="aside"><h2>What I left out</h2>{SET_ASIDE.map((s) => <p key={s.name}><b>{s.name}.</b> {s.reason}</p>)}</section>
        </>}
      </div>
      {failed && <div className="dock"><button className="btn" onClick={retry}><RefreshCw size={16} /> Try again</button></div>}
      {ready && <div className="dock"><Fit t={t} />{none ? <p className="err">Add at least one place to make a plan.</p> : more > 0 && <p className="err">That's {more} more than fits comfortably. Remove {more === 1 ? 'one' : 'some'}, or keep them and have fuller days.</p>}
        <button className="btn" disabled={none} onClick={() => go('route')}>{more > 0 ? 'Keep them all and see my days' : 'See my itinerary'}</button></div>}
    </div>
  )
}

// ---------- The days ----------

/** Days with only the stops. Trains and flights come in once they are chosen. */
export const dayStops = (t: Trip) => itinerary(t).map((d) => ({ ...d, slots: d.slots.filter((s) => s.place || s.eat) })).filter((d) => DATES[t.date ?? 'ny'].days.slice(1, 4).includes(d.day))

export function RouteStep() {
  const t = useTrip()
  const [adding, setAdding] = useState(false)
  const [undo, setUndo] = useState<PlaceId | EatId | null>(null)
  const days = dayStops(t), n = active(t).length - 1, sunday = days.findIndex((d) => d.day.startsWith('Sun'))
  const steps: Step[] = [
    ['Grouping stops by direction', 'Stops on the same side of town share a day', t.places.map((p) => PLACES[p].name).slice(0, 4)],
    ['Placing sunrise and sunset', `Up at 5:30 am on ${days[1].day.slice(0, 3)}, at the viewpoint in time for sunset`, [`Sunrise ${DATES[t.date ?? 'ny'].sunrise}`, `Sunset ${DATES[t.date ?? 'ny'].sunset}`]],
    ['Finding food on the way', t.eats.length ? `${t.eats.length} stops, set in free gaps between places` : 'No restaurants picked, so meals stay open', t.eats.map((e) => EATS[e].name)],
  ]
  const { step, ready, seconds, skip } = useThinking('route', steps.length, 1500)
  useEffect(() => { if (!undo) return; const id = window.setTimeout(() => setUndo(null), 5000); return () => clearTimeout(id) }, [undo])
  const out = [...(Object.keys(PLACES) as PlaceId[]).filter((p) => !t.places.includes(p)), ...(Object.keys(EATS) as EatId[]).filter((e) => !t.eats.includes(e) && (!EATS[e].near || t.places.includes(EATS[e].near)))]
  const more = overBy(t)
  return (
    <div className="screen">
      <Top title="Your three days" onBack={() => go('places')} sub={ready ? `${t.places.length} places, ${t.eats.length} food stops` : undefined} agent={ready ? ['needs', 'Change anything, then ask your friends'] : undefined} />
      {!ready ? <div className="scroll"><Thinking steps={steps} step={step} seconds={seconds} onSkip={skip} /><div className="skeletons" aria-hidden="true"><i /></div></div> : <div className="scroll">
        <Worked steps={steps} seconds={t.thought.route} unsure="Arrival and leaving times come in once you choose how to travel." />
        {days.map((d, i) => { const pic = d.slots.find((s) => s.place && ['reiek', 'vantawng', 'hmuifang', 'durtlang', 'temple'].includes(s.place))?.place, drive = d.slots.reduce((a, s) => a + (s.place ? PLACES[s.place].driveMins : 0), 0); return (
          <section className="day" key={d.day}>{pic && <Photo name={pic} kind={PLACES[pic].kind} />}<h2>{`Day ${i + 1}`}<span>{d.day}{drive ? `, ${hours(drive)} driving` : ''}</span></h2>
            {d.slots.length === 0 ? <p className="muted">Free. Add something, or keep it slow.</p> : <ol>{d.slots.map((s) => { const id = (s.place ?? s.eat)!; return (
              <li key={id}><time>{s.time}</time><div className="grow"><b>{s.text}</b><p>{isEat(id) ? s.note : s.note ?? PLACES[id].distance}</p></div><button className="icon-btn small" aria-label={`Remove ${s.text}`} onClick={() => { change(id); setUndo(id) }}><X size={16} /></button></li>) })}</ol>}
            {i === sunday && <p className="hint">Most shops close on Sunday.</p>}
          </section>) })}
        <button className="btn ghost full" onClick={() => setAdding(true)}><Plus size={17} /> Add a place or restaurant</button>
        <MapSketch places={t.places} />
        <p className="hint">So far about {rupees(costs(t).each)} each, if you take the night train and Clara's hotel pick. You choose both next.</p>
      </div>}
      {undo && <div className="toast undo" role="status">Removed {nameOf(undo)} <button onClick={() => { change(undo); setUndo(null) }}>Undo</button></div>}
      {ready && <div className="dock">{more > 0 && <p className="err">{more} more than fits comfortably. The days will be full.</p>}<button className="btn" disabled={t.places.length === 0} onClick={() => askFriends('places')}><Users size={17} /> {t.reviews.places ? 'Back to the review' : `Ask ${n} friends to review`}</button></div>}
      {adding && <Sheet title="Add to your trip" onClose={() => setAdding(false)} footer={<button className="btn" onClick={() => setAdding(false)}>Done</button>}>
        {out.length === 0 ? <p>Everything I found is already in.</p> : <div className="stack">{out.map((id) => <div key={id} className="option add"><div className="grow"><b>{nameOf(id)}</b><p>{(isEat(id) ? EATS[id] : PLACES[id]).why}</p></div><Toggle on={false} name={nameOf(id)} onClick={() => change(id)} /></div>)}</div>}
        <p className="hint"><Check size={13} /> I'll fit it into the right day for you.</p>
      </Sheet>}
    </div>
  )
}
