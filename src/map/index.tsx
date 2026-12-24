import { BedDouble, Binoculars, Church, MapPin, Mountain, Trees, Waves } from 'lucide-react'
import type { PlaceId, StayId, Trip } from '../engine/types'
import near from './map-near.jpg'
import south from './map-south.jpg'
import data from './map.json'

type Spot = 'reiek' | 'durtlang' | 'temple' | 'hmuifang' | 'vantawng'
const PINS: Record<Spot, [label: string, icon: typeof Mountain, side: 'left' | 'right' | 'below']> = {
  reiek: ['Reiek Tlang', Mountain, 'right'], durtlang: ['Durtlang hills', Binoculars, 'right'], temple: ["Solomon's Temple", Church, 'left'],
  hmuifang: ['Hmuifang', Trees, 'right'], vantawng: ['Vantawng Falls', Waves, 'right'],
}
/** Town names, drawn over the picture so they stay sharp. */
const TOWNS = { near: [['sairang', 'Sairang station'], ['city', 'AIZAWL']], south: [['serchhip', 'Serchhip']] } as const

/**
 * Real roads, rivers and hills, drawn from open data (see README). The routes follow the roads.
 * Only the hotels are made up, so their pins are too.
 */
export function TripMap({ places, stay }: { places: PlaceId[]; /** Left out until a hotel is chosen. */ stay?: Trip['stay'] }) {
  const far = places.includes('hmuifang') || places.includes('vantawng')
  const view = far ? 'south' : 'near', [w, h, img] = far ? [354, 380, south] : [354, 290, near]
  const at = data[view].at as unknown as Record<string, [number, number]>
  const from = (stay && stay !== 'lodge' ? stay : 'tlangview') as Exclude<StayId, 'lodge'>
  const ways = data[view].way[from] as Partial<Record<Spot, string>>
  const spots = (Object.keys(PINS) as Spot[]).filter((p) => places.includes(p))
  // Seen from further away, stops inside Aizawl would sit on top of each other.
  const close = (p: Spot) => far && (p === 'durtlang' || p === 'temple')
  const pin = ([x, y]: [number, number], label: string, Icon: typeof Mountain, side: 'left' | 'right' | 'below', home = false) => (
    <g key={label} className={home ? 'pin home' : 'pin'}><circle cx={x} cy={y} r="13" /><Icon x={x - 7.5} y={y - 7.5} width={15} height={15} color="#fff" strokeWidth={2.2} />
      <text x={side === 'left' ? x - 18 : side === 'right' ? x + 18 : x} y={side === 'below' ? y + 28 : y + 4.5} textAnchor={side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle'}>{label}</text></g>)
  return (
    <figure className="map">
      <div><img src={img} alt="" width={w} height={h} />
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Map of your trip around Aizawl, with ${spots.map((p) => PINS[p][0]).join(', ')}`}>
          {TOWNS[view].filter(([k]) => stay || k !== 'city').map(([k, name]) => <text key={k} className={name === 'AIZAWL' ? 'town city' : 'town'} x={at[k][0] + (name === 'AIZAWL' ? 34 : 6)} y={at[k][1] + (name === 'AIZAWL' ? 24 : 4)}>{name}</text>)}
          {['way-edge', 'way'].map((c) => <g key={c} className={c}>{spots.map((p) => ways[p] && <path key={p} d={ways[p]} />)}</g>)}
          {spots.filter(close).map((p) => <circle key={p} className="dot" cx={at[p][0]} cy={at[p][1]} r="4.5" />)}
          {spots.filter((p) => !close(p)).map((p) => pin(at[p], PINS[p][0], PINS[p][1], far && p === 'reiek' ? 'left' : PINS[p][2]))}
          {pin(at[from], stay ? 'Your stay' : 'Aizawl', stay ? BedDouble : MapPin, 'right', true)}
        </svg></div>
      <figcaption>{stay ? 'The hotel’s spot is a sample. ' : ''}Map data © OpenStreetMap contributors, Overture Maps</figcaption>
    </figure>
  )
}
