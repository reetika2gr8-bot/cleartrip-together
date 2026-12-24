import { StrictMode, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { RotateCcw } from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import { CoordinatorApp } from './coordinator'
import { active } from './engine/engine'
import { FriendApp } from './friend'
import { resetDemo, startAtReview, useTrip } from './store'

/**
 * On a desktop each phone keeps its real 390 × 844 shape and shrinks as a whole to fit a short
 * window. Below 0.66 the text gets hard to read, so the page scrolls instead.
 */
function useFit() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current
      if (!el) return
      const stacked = window.innerWidth <= 1140 ? (el.querySelector<HTMLElement>('.demo')?.offsetHeight ?? 0) + 16 : 0
      const k = Math.min(1, (window.innerHeight - (window.innerHeight <= 760 ? 68 : 94) - stacked) / 844)
      el.style.setProperty('--fit', Math.max(0.66, k).toFixed(3))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  })
  return ref
}

function App() {
  const fit = useFit()
  const t = useTrip()
  const initial = new URLSearchParams(location.search).get('as')
  const [friend, setFriend] = useState(initial && initial !== 'aarav' ? initial : 'zoya')
  const [front, setFront] = useState<'aarav' | 'friend'>(initial && initial !== 'aarav' ? 'friend' : 'aarav')
  const [fail, setFail] = useState(false)
  const [run, setRun] = useState(0)
  const [skipped, setSkipped] = useState(false)
  const failed = useCallback(() => setFail(false), [])
  const open = (id: string) => { setFriend(id); setFront('friend') }
  const others = t.members.filter((m) => m.role !== 'coordinator')
  const reset = () => { resetDemo(); setFront('aarav'); setFriend('zoya'); setFail(false); setSkipped(false); setRun((x) => x + 1) }
  const who = others.find((m) => m.id === friend)?.name ?? 'Friend'
  const skipToFriend = () => { startAtReview(); setSkipped(true); setFriend('zoya'); setFront('friend'); setFail(false); setRun((x) => x + 1) }
  return (
    <div className={`stage front-${front}`} key={run} ref={fit}>
      <aside className="demo" aria-label="About this demo">
        <div className="intro">
          <h1><span className="on-wide">You're Aarav, the planner</span><span className="on-narrow">{front === 'friend' ? `This is ${who}'s phone` : "You're Aarav, the planner"}</span></h1>
          <p>{who} is one of your friends. What you plan shows up on both phones, and you can tap on either one.</p>
        </div>
        <div className="switch" role="group" aria-label="Whose phone"><button aria-pressed={front === 'aarav'} onClick={() => setFront('aarav')}>Aarav</button><button aria-pressed={front === 'friend'} onClick={() => setFront('friend')}>{who}</button></div>
        <div className="skip"><button className="btn ghost" onClick={skipToFriend}>Skip to Zoya's part</button><p>Opens a ready-made itinerary for Zoya to review.</p></div>
        <label className="whose">Friend's phone<select value={friend} onChange={(e) => open(e.target.value)}>{(active(t).length ? others : []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <button className="reset" onClick={reset} aria-label="Start the demo again"><RotateCcw size={15} /><span>Start again</span></button>
        <p className="concept">Design concept with sample data and a simulated AI. Not made by Cleartrip.</p>
        <details className="demo-more"><summary>Demo options</summary>
          <label className="check"><input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> Make the next search fail</label></details>
      </aside>
      <main className="phones">
        <section className="phone-wrap p-aarav" aria-label="Aarav's phone"><h2>Aarav, that's you</h2><div className="phone"><CoordinatorApp inTrip={skipped} openFriend={open} failNext={fail} onFailed={failed} /></div></section>
        <section className="phone-wrap p-friend" aria-label="Friend's phone"><h2>{who}, one of your friends</h2><div className="phone"><FriendApp key={friend} id={friend} onSkip={skipToFriend} /></div></section>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
