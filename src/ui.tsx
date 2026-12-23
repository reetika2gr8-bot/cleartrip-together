import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ExternalLink, X } from 'lucide-react'
import { AgentMark } from './agent'
import { creditFor, type Place, type Story } from './engine/data'
import { rupees } from './engine/engine'
import type { PlaceId } from './engine/types'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Rolls from the old amount to the new one, so a change in price is noticed. */
export function Money({ value }: { value: number }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    if (from.current === value) return
    if (still()) { from.current = value; setShown(value); return }
    const a = from.current, t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 500)
      const v = a + (value - a) * (1 - Math.pow(1 - k, 3))
      from.current = v
      setShown(v)
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <span className="money">{rupees(shown)}</span>
}

export const Delta = ({ value }: { value: number }) =>
  value === 0 ? <span className="delta">Same price</span> : <span className={'delta ' + (value > 0 ? 'up' : 'down')}>{value > 0 ? '+' : '−'}{rupees(Math.abs(value))} each</span>

export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    return () => prev?.focus?.({ preventScroll: true })
  }, [])
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <header><h2>{title}</h2><button className="icon-btn" aria-label="Close" onClick={onClose}><X size={20} /></button></header>
        <div className="sheet-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  )
}

export const Avatar = ({ name, dim }: { name: string; dim?: boolean }) => <span className={'avatar a' + (name.charCodeAt(0) % 4) + (dim ? ' dim' : '')} aria-hidden="true">{name[0]}</span>

/** One line of history. The agent's own work carries its mark, people carry their initial. */
export const FeedWho = ({ who, text }: { who: string; text: string }) => <>
  {who === 'Trip agent' ? <AgentMark size={26} /> : <Avatar name={who} />}<div className="grow"><b>{who}</b> {text}</div></>

// ---------- Illustrations ----------
// Flat scenes in the manner of the app's own category art. A real photo in
// public/photos/<place id>.jpg takes over when it exists.

const SKY: Record<Place['kind'], [string, string]> = {
  peak: ['#BFE3F2', '#EAF6F4'], sunset: ['#F7A072', '#FDE3B8'], temple: ['#CBE7F5', '#F3F9FB'], stars: ['#14213F', '#31507A'],
  sunrise: ['#F9C9A0', '#FFF0CF'], meadow: ['#C7E8EC', '#F2F9EE'], falls: ['#BFE0DC', '#E8F4EC'],
}
const HILLS: Record<Place['kind'], string[]> = {
  peak: ['#8FBFC0', '#5C9C8C', '#2F6F5E'], sunset: ['#C97B63', '#8F5359', '#553B52'], temple: ['#A5CDBF', '#74AE94', '#4B8B70'], stars: ['#24395F', '#1B2B4B', '#101B33'],
  sunrise: ['#D9A38A', '#8FA08A', '#4F7A68'], meadow: ['#A9D3B4', '#83BD84', '#5C9F5F'], falls: ['#7DB59F', '#4C8C74', '#2E6653'],
}
const ridge = (seed: number, base: number, amp: number) => {
  let d = `M0 200 L0 ${base}`
  for (let x = 0; x <= 320; x += 20) d += ` L${x} ${(base - amp * (0.5 + 0.5 * Math.sin(x / 41 + seed)) - amp * 0.35 * Math.sin(x / 17 + seed * 2.3)).toFixed(1)}`
  return d + ' L320 200 Z'
}

export function Scene({ kind }: { kind: Place['kind'] }) {
  const [a, b] = SKY[kind]
  const h = HILLS[kind]
  const id = 'sky-' + kind
  return (
    <svg className="scene" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
      <rect width="320" height="200" fill={`url(#${id})`} />
      {kind === 'sunset' && <circle cx="226" cy="98" r="25" fill="#FFF1C9" />}
      {kind === 'sunrise' && <circle cx="112" cy="104" r="23" fill="#FFFBEA" />}
      {(kind === 'peak' || kind === 'temple' || kind === 'meadow') && <g fill="#fff" opacity=".85"><ellipse cx="70" cy="42" rx="30" ry="7" /><ellipse cx="90" cy="36" rx="19" ry="8" /><ellipse cx="246" cy="58" rx="25" ry="6" /></g>}
      {kind === 'stars' && <g fill="#FFF6DA">{Array.from({ length: 54 }, (_, i) => <circle key={i} cx={(Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 320} cy={(Math.sin(i * 78.233) * 12543.853 % 1 + 1) % 1 * 112} r={i % 9 === 0 ? 1.9 : i % 3 === 0 ? 1.2 : 0.75} opacity={0.55 + (i % 4) * 0.15} />)}</g>}
      <path d={ridge(1.2, kind === 'peak' ? 118 : 126, 22)} fill={h[0]} />
      {kind === 'peak' && <path d="M118 200 L166 66 L184 60 L205 84 L262 200 Z" fill="#457F70" />}
      {kind === 'peak' && <path d="M184 60 L205 84 L262 200 L204 200 Z" fill="#376B5E" />}
      <path d={ridge(3.1, 152, 20)} fill={h[1]} />
      {kind === 'temple' && <g fill="#fff"><rect x="118" y="100" width="84" height="54" /><path d="M112 100h96l-10-12h-76z" fill="#E4EDF2" /><rect x="122" y="66" width="13" height="34" /><rect x="185" y="66" width="13" height="34" /><path d="M120 66l8.500-15 8.500 15zM183 66l8.500-15 8.500 15z" fill="#6C93AB" /><rect x="151" y="122" width="18" height="32" rx="9" fill="#6C93AB" /></g>}
      {kind === 'falls' && <g><path d="M136 62h50l12 138h-76z" fill="#2F5F50" /><path d="M153 62h15l7 118h-28z" fill="#F4FBFB" /><path d="M158 62h3l1 118h-7z" fill="#CFE8E8" /><ellipse cx="161" cy="181" rx="33" ry="6" fill="#DDF1EF" /></g>}
      <path d={ridge(5.4, 181, 13)} fill={h[2]} />
      {kind === 'stars' && <g><path d="M206 172l22-27 22 27z" fill="#E9A25B" /><path d="M228 145l6 27h-12z" fill="#FFE2A8" /></g>}
      {kind === 'meadow' && <g fill="#3F7D48">{[38, 58, 250, 276, 292].map((x, i) => <path key={x} d={`M${x} ${178 - (i % 2) * 5}l8-26 8 26z`} />)}</g>}
    </svg>
  )
}

const PHOTOS = import.meta.glob<string>('./photos/*.jpg', { eager: true, query: '?url', import: 'default' })
export const photoOf = (name: string): string | undefined => PHOTOS[`./photos/${name}.jpg`]

/** A picture with its origin on it, so an AI image is never taken for a real one. */
export function Photo({ name, kind = 'peak', children }: { name: string; kind?: Place['kind']; children?: ReactNode }) {
  const src = photoOf(name), credit = creditFor(name)
  return (
    <div className="photo">
      {src ? <img src={src} alt="" /> : <Scene kind={kind} />}
      {children && <div className="photo-text">{children}</div>}
      <PhotoTag>{!src ? 'Illustration' : credit.url ? <a href={credit.url} target="_blank" rel="noreferrer">{credit.by}</a> : credit.by}</PhotoTag>
    </div>
  )
}
const PhotoTag = ({ children }: { children: ReactNode }) => <span className="photo-tag">{children}</span>

export const Thumb = ({ name }: { name: string }) => { const src = photoOf(name); return src ? <img className="thumb" src={src} alt="" /> : null }

/** What a real traveller wrote, summarised and linked. */
export const StoryLine = ({ s }: { s: Story }) => (
  <a className="story" href={s.url} target="_blank" rel="noreferrer"><span>{s.text}</span><small><b>{s.who}</b>, {s.when}. Read it on {s.site} <ExternalLink size={12} /></small></a>
)

/** Directions only. Labelled as a sketch because distances are not to scale. */
export function MapSketch({ places }: { places: PlaceId[] }) {
  const on = (p: PlaceId) => places.includes(p)
  const stop = (x: number, y: number, label: string, anchor: 'start' | 'end' | 'middle', show: boolean, dy = 4) => (
    <g opacity={show ? 1 : 0.35} className="fade"><circle cx={x} cy={y} r="6" fill={show ? '#1b1b1b' : '#fff'} stroke="#1b1b1b" strokeWidth="1.500" /><text x={anchor === 'middle' ? x : x + (anchor === 'start' ? 12 : -12)} y={y + dy} textAnchor={anchor}>{label}</text></g>
  )
  return (
    <figure className="map">
      <svg viewBox="0 0 340 176" role="img" aria-label="Sketch of directions: Reiek is west of Aizawl, Hmuifang and Vantawng Falls are south.">
        <path d="M0 150 C70 120 90 60 160 52 S290 30 340 8 V176 H0Z" fill="#E4F0EA" />
        <g fill="none" strokeWidth="3" strokeLinecap="round">
          <path className="fade" d="M196 52 C158 40 130 64 92 62" stroke={on('reiek') ? '#FF501B' : '#C9D3DA'} strokeDasharray={on('reiek') ? undefined : '3 7'} />
          <path className="fade" d="M196 52 C210 76 188 88 200 108" stroke={on('hmuifang') || on('vantawng') ? '#FF501B' : '#C9D3DA'} strokeDasharray={on('hmuifang') || on('vantawng') ? undefined : '3 7'} />
          <path className="fade" d="M200 108 C214 126 200 138 214 152" stroke={on('vantawng') ? '#FF501B' : '#C9D3DA'} strokeDasharray={on('vantawng') ? undefined : '3 7'} />
        </g>
        {stop(92, 62, 'Reiek', 'middle', on('reiek'), 23)}
        {stop(200, 108, 'Hmuifang', 'start', on('hmuifang'))}
        {stop(214, 152, 'Vantawng Falls', 'start', on('vantawng'))}
        <circle cx="196" cy="52" r="9" fill="#FF501B" stroke="#fff" strokeWidth="3" /><text x="212" y="50" className="strong">Aizawl, your stay</text>
      </svg>
      <figcaption>Sketch of directions, not to scale</figcaption>
    </figure>
  )
}
