import { StrictMode, useCallback, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { RotateCcw } from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import { CoordinatorApp } from './coordinator'
import { active } from './engine/engine'
import { FriendApp } from './friend'
import { resetDemo, useTrip } from './store'

function App() {
  const t = useTrip()
  const initial = new URLSearchParams(location.search).get('as')
  const [friend, setFriend] = useState(initial && initial !== 'aarav' ? initial : 'zoya')
  const [front, setFront] = useState<'aarav' | 'friend'>(initial && initial !== 'aarav' ? 'friend' : 'aarav')
  const [fail, setFail] = useState(false)
  const [run, setRun] = useState(0)
  const failed = useCallback(() => setFail(false), [])
  const open = (id: string) => { setFriend(id); setFront('friend') }
  const others = t.members.filter((m) => m.role !== 'coordinator')
  const reset = () => { resetDemo(); setFront('aarav'); setFriend('zoya'); setFail(false); setRun((x) => x + 1) }
  return (
    <div className={'stage front-' + front} key={run}>
      <aside className="demo" aria-label="Demo controls">
        <p className="concept">Design concept with sample data and a simulated AI agent. Not made by or connected to Cleartrip.</p>
        <div className="switch" role="group" aria-label="Whose phone"><button aria-pressed={front === 'aarav'} onClick={() => setFront('aarav')}>Aarav</button><button aria-pressed={front === 'friend'} onClick={() => setFront('friend')}>{others.find((m) => m.id === friend)?.name ?? 'Friend'}</button></div>
        <button className="reset" onClick={reset} aria-label="Start the demo again"><RotateCcw size={15} /><span>Start again</span></button>
        <div className="demo-more"><h1>One group trip, two phones</h1><p>Aarav plans on the left. Friends follow on the right, and changes appear on both as they happen.</p>
          <label>Friend's phone<select value={friend} onChange={(e) => open(e.target.value)}>{(active(t).length ? others : []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          <label className="check"><input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> Make the next search fail</label></div>
      </aside>
      <main className="phones">
        <section className="phone-wrap p-aarav" aria-label="Aarav's phone"><h2>Aarav, planning</h2><div className="phone"><CoordinatorApp openFriend={open} failNext={fail} onFailed={failed} /></div></section>
        <section className="phone-wrap p-friend" aria-label="Friend's phone"><h2>{others.find((m) => m.id === friend)?.name ?? 'Friend'}, following along</h2><div className="phone"><FriendApp key={friend} id={friend} /></div></section>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
