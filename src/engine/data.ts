import type { CarId, DateId, PlaceId, StayId, TrainId } from './types'

// Everything here is sample data unless `source` names where a fact came from.

export interface Place {
  name: string
  kind: 'peak' | 'sunset' | 'temple' | 'stars' | 'sunrise' | 'meadow' | 'falls'
  side: 'west' | 'near' | 'south'
  visit: string
  driveMins: number
  distance: string
  fee: number
  /** Extra hire cost for the whole group because of the distance. */
  carExtra: number
  why: string
  watch?: string
  source: string
}

export const PLACES: Record<PlaceId, Place> = {
  sunrise: { name: 'Sunrise from the ridge', kind: 'sunrise', side: 'near', visit: '1 hr', driveMins: 0, distance: 'At the stay', fee: 0, carExtra: 0, why: 'You asked for sunrise. It comes up at about 5:58 am.', watch: 'Fog can hide it', source: 'Sunrise time calculated for 5 Feb 2027' },
  reiek: { name: 'Reiek Tlang', kind: 'peak', side: 'west', visit: '4 hr', driveMins: 120, distance: '29 km west', fee: 100, carExtra: 0, why: 'The big view of the trip, with a Mizo village at the base.', watch: 'Open 8 am to 5 pm, so not for sunrise', source: 'Distance: Outlook Traveller. Hours: Incredible India' },
  durtlang: { name: 'Durtlang hills', kind: 'sunset', side: 'near', visit: '1.5 hr', driveMins: 30, distance: 'Close to the stay', fee: 0, carExtra: 0, why: 'Sunset over the city at about 5:08 pm, a short drive away.', source: 'Sunset time calculated for 5 Feb 2027. Drive time is a sample' },
  stars: { name: 'Stargazing at the stay', kind: 'stars', side: 'near', visit: '1 hr', driveMins: 0, distance: 'At the stay', fee: 0, carExtra: 0, why: 'You asked for stars, and there is no driving at night.', watch: 'Needs a clear sky', source: 'Moon phase calculated. Weather is not checked' },
  temple: { name: "Solomon's Temple", kind: 'temple', side: 'near', visit: '1 hr', driveMins: 60, distance: 'In Aizawl', fee: 0, carExtra: 0, why: 'An easy first stop on the day you arrive.', watch: 'Kept off Sunday, when there are services', source: 'Drive time is a sample' },
  hmuifang: { name: 'Hmuifang', kind: 'meadow', side: 'south', visit: '2 hr', driveMins: 160, distance: '50 km south', fee: 250, carExtra: 1500, why: 'Grassland and cliffs, good for a slow picnic.', watch: 'Opposite direction to Reiek', source: 'Distance and drive time: Aizawl district website' },
  vantawng: { name: 'Vantawng Falls', kind: 'falls', side: 'south', visit: '1.5 hr', driveMins: 240, distance: 'Further south', fee: 350, carExtra: 1500, why: 'A tall waterfall past Hmuifang.', watch: 'Makes Saturday a long driving day', source: 'Drive time is a sample' },
}

export const SET_ASIDE = [
  { name: 'Tam Dil lake', reason: 'East of Aizawl, away from every other stop. It would take most of a day.' },
  { name: 'Phawngpui peak', reason: 'Too far south for a three-day trip.' },
]

export interface Stay {
  name: string
  area: string
  double: number
  triple: number
  doubles: number
  triples: number
  bookable: boolean
  check: 'confirmed' | 'listed' | 'unable'
  checkText: string
  perks: string[]
}

export const NIGHTS = 2
export const DAYS = 3

export const STAYS: Record<StayId, Stay> = {
  hillcrest: { name: 'Hillcrest Homestay', area: 'Durtlang ridge', double: 2000, triple: 2500, doubles: 4, triples: 1, bookable: true, check: 'confirmed', checkText: 'Property confirmed the rooms', perks: ['Valley view', 'Breakfast'] },
  tlangview: { name: 'Tlang View Hotel', area: 'Central Aizawl', double: 2800, triple: 3500, doubles: 6, triples: 2, bookable: true, check: 'listed', checkText: 'Listed, not confirmed yet', perks: ['Lift', 'Restaurant'] },
  lodge: { name: 'State tourist lodge', area: 'Aizawl', double: 1400, triple: 1900, doubles: 4, triples: 2, bookable: false, check: 'unable', checkText: "Couldn't confirm by phone", perks: ['Government run', 'Basic rooms'] },
}

export const CARS: Record<CarId, { name: string; seats: number; perDay: number }> = {
  hatch: { name: 'Small car', seats: 4, perDay: 2200 },
  mid: { name: '6-seater', seats: 5, perDay: 3000 },
  suv: { name: '7-seater SUV', seats: 6, perDay: 4000 },
  two: { name: 'SUV and small car', seats: 10, perDay: 6200 },
}

export const TRAINS: Record<TrainId, { name: string; fare: number; note: string }> = {
  ac3: { name: 'AC 3 Tier', fare: 1600, note: 'Air-conditioned, bedding provided' },
  sleeper: { name: 'Sleeper', fare: 600, note: 'No air conditioning, bring a blanket' },
}

export const MEALS_PER_DAY = 500
export const PERMIT = 300

export const DATES: Record<DateId, { label: string; short: string; moon: string; stars: string; days: string[] }> = {
  feb: { label: '5–7 February', short: '5–7 Feb', moon: 'Moon about 3% lit', stars: 'Dark sky, best for stars', days: ['Thu 4 Feb', 'Fri 5 Feb', 'Sat 6 Feb', 'Sun 7 Feb', 'Mon 8 Feb'] },
  jan: { label: '23–25 January', short: '23–25 Jan', moon: 'Moon almost full', stars: 'Too bright for stars', days: ['Fri 22 Jan', 'Sat 23 Jan', 'Sun 24 Jan', 'Mon 25 Jan', 'Tue 26 Jan'] },
}

export const NAMES = ['Aarav', 'Meera', 'Kabir', 'Zoya', 'Dev', 'Lalit', 'Tara', 'Imran']

/** Sample replies, used when nobody fills in a friend's form by hand. */
export const SAMPLE_REPLIES: Record<string, { freeDates: DateId[]; limit: number | null; food: string }> = {
  meera: { freeDates: ['jan', 'feb'], limit: 12000, food: 'Vegetarian' },
  kabir: { freeDates: ['jan', 'feb'], limit: null, food: 'No preference' },
  zoya: { freeDates: ['jan', 'feb'], limit: 9000, food: 'No preference' },
  dev: { freeDates: ['feb'], limit: 10000, food: 'No preference' },
  lalit: { freeDates: ['jan', 'feb'], limit: null, food: 'Vegetarian' },
  tara: { freeDates: ['jan', 'feb'], limit: null, food: 'No preference' },
  imran: { freeDates: ['jan', 'feb'], limit: 11000, food: 'Halal' },
}

export const STARTER =
  "We are six friends planning a three-day trip to Aizawl from Guwahati. We want beautiful scenic places, sunrise, sunset and stargazing. We don't want to spend most of our trip travelling between places. Help us plan everything."
