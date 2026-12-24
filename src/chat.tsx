import { useId, useState } from 'react'
import { ArrowUp, Mic } from 'lucide-react'

/** The sparkle and lens that Cleartrip's own AI Search uses in its box. */
const AskIcon = () => (
  <svg className="ask-icon" width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true"><path d="M16.2 5.6a8.200 8.200 0 1 0 4.300 7.300M17.600 19l4.400 4.400" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" /><path d="M20.500 1.500c.6 3 1.500 3.900 4.500 4.500-3 .6-3.900 1.500-4.500 4.500-.6-3-1.500-3.900-4.500-4.500 3-.6 3.900-1.500 4.500-4.500Z" fill="currentColor" /></svg>
)

/** The one place to talk to Clara. It looks and behaves the same on every screen. */
export function ChatBox({ value, onChange, onSend, placeholder, label, sendable = true, onMic, busy, onStop, ideas = [] }: {
  value: string; onChange: (x: string) => void; onSend: (x: string) => void; placeholder: string; label: string
  sendable?: boolean; onMic?: () => void
  /** What Clara is doing with the last request. The send button turns into a stop button. */
  busy?: string; onStop?: () => void
  /** Short requests to tap, shown once the box is in use. */
  ideas?: string[]
}) {
  const [focused, setFocused] = useState(false)
  const id = useId()
  const send = () => { if (value.trim() && !busy) onSend(value) }
  return (
    <div className="chat-box">
      {busy && <p className="chat-busy" role="status">{busy}...</p>}
      {focused && !busy && !value && ideas.length > 0 && <div className="chat-ideas">{ideas.map((x) => <button type="button" key={x} onMouseDown={(e) => e.preventDefault()} onClick={() => onSend(x)}>{x}</button>)}</div>}
      <form onSubmit={(e) => { e.preventDefault(); send() }}>
        <AskIcon />
        <textarea id={id} rows={Math.min(6, Math.ceil(Math.max(1, value.length) / 25))} value={value} placeholder={placeholder} aria-label={label} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
        {busy ? <button type="button" className="chat-stop" aria-label="Stop" onClick={onStop}><i /></button> : <>
          {onMic && <button type="button" className="mic" aria-label="Speak your idea" onClick={onMic}><Mic size={20} /></button>}
          {sendable && value.trim() !== '' && <button className="chat-send" aria-label="Send"><ArrowUp size={22} strokeWidth={1.800} /></button>}</>}
      </form>
      <p className="chat-note">AI can make mistakes, verify important details.</p>
    </div>
  )
}
