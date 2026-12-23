import type { CarId, DateId, DestId, PlaceId, StayId, TrainId, Wish } from './types'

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
  hillcrest: { name: 'Hillcrest Homestay', area: 'Durtlang ridge', double: 2000, triple: 2500, doubles: 4, triples: 1, bookable: true, check: 'confirmed', checkText: 'Property confirmed', perks: ['Valley view', 'Breakfast'] },
  tlangview: { name: 'Tlang View Hotel', area: 'Central Aizawl', double: 2800, triple: 3500, doubles: 6, triples: 2, bookable: true, check: 'listed', checkText: 'Listed, not confirmed yet', perks: ['Lift', 'Restaurant'] },
  lodge: { name: 'State tourist lodge', area: 'Aizawl', double: 1400, triple: 1900, doubles: 4, triples: 2, bookable: false, check: 'unable', checkText: "Couldn't confirm by phone", perks: ['Government run', 'Basic rooms'] },
}

export const CARS: Record<CarId, { name: string; seats: number; perDay: number }> = {
  hatch: { name: 'Small car', seats: 4, perDay: 2200 },
  mid: { name: '6-seater', seats: 5, perDay: 3000 },
  suv: { name: '7-seater SUV', seats: 6, perDay: 4000 },
  two: { name: 'SUV and small car', seats: 10, perDay: 6200 },
}

/** Every way of getting there. `fare` is both ways for one person. */
export const TRAINS: Record<TrainId, { name: string; trip: string; fare: number; note: string; times: string }> = {
  ac3: { name: 'AC 3 Tier', trip: 'Night train', fare: 1600, note: 'Air-conditioned, bedding provided', times: '7:00 pm to 8:30 am' },
  sleeper: { name: 'Sleeper', trip: 'Night train', fare: 600, note: 'No air conditioning, bring a blanket', times: '7:00 pm to 8:30 am' },
  flight: { name: 'Direct flight', trip: 'Flight', fare: 7662, note: 'IndiGo, 1 hr 10 min to Lengpui airport', times: '12:20 pm to 1:30 pm' },
}
export const FLIGHT_SOURCE = 'https://www.cleartrip.com/flight-schedule/guwahati-aizawl-flights.html'

export const MEALS_PER_DAY = 500
export const PERMIT = 300

export const DATES: Record<DateId, { label: string; short: string; moon: string; stars: string; days: string[] }> = {
  feb: { label: '5–7 February', short: '5–7 Feb', moon: 'Moon about 3% lit', stars: 'Dark sky, best for stars', days: ['Thu 4 Feb', 'Fri 5 Feb', 'Sat 6 Feb', 'Sun 7 Feb', 'Mon 8 Feb'] },
  jan: { label: '23–25 January', short: '23–25 Jan', moon: 'Moon almost full', stars: 'Too bright for stars', days: ['Fri 22 Jan', 'Sat 23 Jan', 'Sun 24 Jan', 'Mon 25 Jan', 'Tue 26 Jan'] },
}

export const NAMES = ['Aarav', 'Meera', 'Kabir', 'Zoya', 'Dev', 'Lalit', 'Tara', 'Imran']

/** Sample replies, used when nobody fills in a friend's form by hand. */
export const SAMPLE_REPLIES: Record<string, { freeDates: DateId[]; limit: number | null; food: string; wishes: Wish[]; been: DestId[] }> = {
  meera: { freeDates: ['jan', 'feb'], limit: 12000, food: 'Vegetarian', wishes: ['views', 'rest'], been: ['nongjrong'] },
  kabir: { freeDates: ['jan', 'feb'], limit: null, food: 'No preference', wishes: ['trek'], been: [] },
  zoya: { freeDates: ['jan', 'feb'], limit: 9000, food: 'No preference', wishes: ['stars'], been: [] },
  dev: { freeDates: ['feb'], limit: 10000, food: 'No preference', wishes: ['falls', 'trek'], been: ['haflong'] },
  lalit: { freeDates: ['jan', 'feb'], limit: null, food: 'Vegetarian', wishes: ['rest'], been: ['nongjrong'] },
  tara: { freeDates: ['jan', 'feb'], limit: null, food: 'No preference', wishes: ['culture'], been: [] },
  imran: { freeDates: ['jan', 'feb'], limit: 11000, food: 'Halal', wishes: ['views'], been: [] },
}

export const STARTER =
  "We are six friends planning a three-day trip from Guwahati. We're stuck between Aizawl and Nongjrong. We want beautiful scenic places, sunrise, sunset and stargazing. We don't want to spend most of our trip travelling between places. Help us plan everything."

// ---------- What friends can ask for ----------

export const WISHES: Record<Wish, { label: string; short: string }> = {
  views: { label: 'Sunrise and sunset', short: 'sunrise and sunset' },
  stars: { label: 'Stargazing', short: 'stargazing' },
  rest: { label: 'Easy days', short: 'easy days' },
  trek: { label: 'A trek', short: 'a trek' },
  falls: { label: 'A waterfall', short: 'a waterfall' },
  culture: { label: 'Local places', short: 'local places' },
}

// ---------- Where to go ----------

/** A real person's published account, summarised in our words and always linked. */
export interface Story { who: string; when: string; text: string; url: string; site: string }

export interface Destination {
  name: string
  state: string
  line: string
  journey: string
  journeyNote: string
  /** Sample estimate for each person, or null when it comes from the plan itself. */
  each: number | null
  season: string
  offers: Wish[]
  stories: Story[]
}

export const DESTS: Record<DestId, Destination> = {
  aizawl: {
    name: 'Aizawl', state: 'Mizoram', line: 'A hill city, with cliffs, stars and a sunset ridge close by',
    journey: 'One night by train', journeyNote: 'You sleep through it, both ways', each: null, season: 'Dry and clear in February', offers: ['views', 'stars', 'rest', 'trek', 'falls', 'culture'],
    stories: [
      { who: 'Aravind Gundumane', when: 'Nov 2022', text: 'Had one clear, vivid evening, while others were misty or wet. Found almost everything shut on Sunday.', url: 'https://aravindgundumane.com/2022/11/best-places-to-visit-in-aizawl', site: 'aravindgundumane.com' },
      { who: 'Suvendu Rout', when: 'Visited Mar 2023', text: 'Ran out of time for Durtlang and listed it as the view to go back for.', url: 'https://stampedmoments.com/?p=26675', site: 'stampedmoments.com' },
    ],
  },
  nongjrong: {
    name: 'Nongjrong', state: 'Meghalaya', line: 'A village above a valley that fills with cloud at sunrise',
    journey: 'About 4 hours by road', journeyNote: 'Four hours back as well, in daylight', each: 6900, season: 'Best from October to May', offers: ['views', 'stars'],
    stories: [{ who: 'Outlook Traveller', when: 'Guide', text: 'A hilltop viewpoint about 60 km from Shillong, known for sunrise over a sea of clouds.', url: 'https://www.outlooktraveller.com/amp/story/destinations/india/a-guide-to-nongjrong-meghalayas-hidden-gem', site: 'outlooktraveller.com' }],
  },
  haflong: {
    name: 'Haflong', state: 'Assam', line: 'A quiet hill town around a lake',
    journey: '333 km by road', journeyNote: 'Or by train, through Lumding', each: 7900, season: 'Cloud over the town in the morning', offers: ['views', 'rest'],
    stories: [{ who: 'Dima Hasao district', when: 'Official site', text: 'Lists the ways to reach Haflong by road and rail, with distances.', url: 'https://dimahasao.assam.gov.in/information-and-services/how-reach', site: 'dimahasao.assam.gov.in' }],
  },
}

/** Traveller accounts for single places. Places without one say so on the card. */
export const STORIES: Partial<Record<PlaceId, Story>> = {
  reiek: { who: 'Suraj Kumar Nath', when: 'Jun 2019', text: 'Went with eight college friends. The fog cleared at the top, and the wind was strong enough to take a cap.', url: 'https://rootsandleisure.com/?p=17018', site: 'rootsandleisure.com' },
  vantawng: { who: 'Aravind Gundumane', when: 'Nov 2022', text: 'The last 4 to 5 km is a narrow concrete road, and a tyre slipped off its edge. Nobody else was there.', url: 'https://aravindgundumane.com/2022/11/vantawng-and-tuirihiau-waterfalls-mizoram', site: 'aravindgundumane.com' },
  temple: { who: 'Aravind Gundumane', when: 'Nov 2022', text: 'Found it calm, with twelve main doors.', url: 'https://aravindgundumane.com/2022/11/best-places-to-visit-in-aizawl', site: 'aravindgundumane.com' },
  durtlang: { who: 'Suvendu Rout', when: 'Visited Mar 2023', text: 'Missed it, and listed it for next time because of the wide view.', url: 'https://stampedmoments.com/?p=26675', site: 'stampedmoments.com' },
}

/**
 * Where each picture came from. To use your own, replace src/photos/<name>.jpg and
 * change its line here to your name.
 */
export const CREDITS: Record<string, { by: string; url?: string }> = {
  temple: { by: 'Photo: Amishjnu, CC0', url: 'https://commons.wikimedia.org/wiki/File:Solomon_Temple_Aizawl_2.jpg' },
}
export const creditFor = (name: string) => CREDITS[name] ?? { by: 'AI image' }
