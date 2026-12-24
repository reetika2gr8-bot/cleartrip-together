import { useEffect, useRef, useState } from 'react'
import { MicOff } from 'lucide-react'
import { STARTER } from './engine/data'

// The browser's own speech recognition, where it has one. TypeScript doesn't ship types for it yet.
interface Heard { results: ArrayLike<ArrayLike<{ transcript: string }>> }
interface Recognizer { lang: string; continuous: boolean; interimResults: boolean; start(): void; abort(): void; onresult: ((e: Heard) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
const Speech = (window as unknown as Record<string, (new () => Recognizer) | undefined>).SpeechRecognition ?? (window as unknown as Record<string, (new () => Recognizer) | undefined>).webkitSpeechRecognition

/** Recording a trip idea. The words land in the text box, so they can be checked before sending. */
export function Voice({ onDone, onClose }: { onDone: (text: string) => void; onClose: () => void }) {
  const [mode, setMode] = useState<'live' | 'blocked' | 'sample'>(Speech ? 'live' : 'blocked')
  const [text, setText] = useState('')
  const [seconds, setSeconds] = useState(0)
  const words = useRef(STARTER.split(' '))

  useEffect(() => {
    if (mode !== 'live' || !Speech) return
    const r = new Speech()
    let stopped = false, before = '', now = ''
    r.lang = 'en-IN'; r.continuous = true; r.interimResults = true
    r.onresult = (e) => { now = Array.from(e.results, (x) => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); setText([before, now].filter(Boolean).join(' ')) }
    r.onerror = (e) => { if (!stopped && e.error !== 'no-speech' && e.error !== 'aborted') { stopped = true; setMode('blocked') } }
    // Phones end a recording after a pause. Carry on until the person says they're done.
    r.onend = () => { if (!stopped) { before = [before, now].filter(Boolean).join(' '); now = ''; try { r.start() } catch { setMode('blocked') } } }
    try { r.start() } catch { setMode('blocked') }
    return () => { stopped = true; r.abort() }
  }, [mode])

  useEffect(() => {
    if (mode === 'blocked') return
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [mode])

  const said = text === '' ? 0 : text.split(' ').length
  useEffect(() => {
    if (mode !== 'sample' || said >= words.current.length) return
    const id = window.setTimeout(() => setText(words.current.slice(0, said + 1).join(' ')), 170)
    return () => clearTimeout(id)
  }, [mode, said])

  if (mode === 'blocked')
    return (
      <div className="voice" role="alert">
        <div className="voice-head"><MicOff size={22} /><div className="grow"><b>I can't use the microphone here</b><p>Allow it in your browser, or hear how it works with a sample.</p></div></div>
        <div className="row"><button className="btn ghost" onClick={onClose}>Type instead</button><button className="btn grow" onClick={() => setMode('sample')}>Play a sample</button></div>
      </div>
    )
  return (
    <div className="voice">
      <div className="voice-head"><span className="rec" /><b className="grow">{mode === 'sample' ? 'Sample voice note' : 'Listening'}</b><time>0:{String(Math.min(59, seconds)).padStart(2, '0')}</time></div>
      <p className={'voice-text ' + (text ? '' : 'muted')} aria-live="polite">{text || 'Try “six of us, Aizawl, New Year weekend”'}</p>
      <div className="wave" aria-hidden="true">{Array.from({ length: 34 }, (_, i) => <i key={i} style={{ animationDelay: `${-((i * 37) % 11) / 10}s`, animationDuration: `${0.7 + ((i * 13) % 6) / 10}s` }} />)}</div>
      <div className="row"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn grow" disabled={!text} onClick={() => onDone(text)}>Use this</button></div>
      {mode === 'live' && !text && seconds >= 5 ? <p className="hint center">Can't hear you yet. <button className="link" onClick={() => { setSeconds(0); setMode('sample') }}>Play a sample</button></p> : mode === 'live' && <p className="hint center">Your browser turns speech into text. You can edit it before sending.</p>}
    </div>
  )
}
