import type { CarId, DateId, DestId, EatId, PlaceId, StayId, TrainId, Wish } from './types'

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
  sunrise: { name: 'Sunrise from the ridge', kind: 'sunrise', side: 'near', visit: '1 hr', driveMins: 0, distance: 'At the stay', fee: 0, carExtra: 0, why: 'It comes up at about 6 am, with no drive to get there.', watch: 'Fog can hide it', source: 'Sunrise time calculated for your dates' },
  reiek: { name: 'Reiek Tlang', kind: 'peak', side: 'west', visit: '4 hr', driveMins: 120, distance: '29 km west', fee: 100, carExtra: 0, why: 'The big view of the trip, with a Mizo village at the base.', watch: 'Open 8 am to 5 pm, so not for sunrise', source: 'Distance: Outlook Traveller. Hours: Incredible India' },
  durtlang: { name: 'Durtlang hills', kind: 'sunset', side: 'near', visit: '1.5 hr', driveMins: 30, distance: 'Close to the stay', fee: 0, carExtra: 0, why: 'Sunset over the city, a short drive away.', source: 'Sunset time calculated for your dates. Drive time is a sample' },
  stars: { name: 'Stargazing at the stay', kind: 'stars', side: 'near', visit: '1 hr', driveMins: 0, distance: 'At the stay', fee: 0, carExtra: 0, why: 'At the stay, so nobody drives at night.', watch: 'Needs a clear sky', source: 'Moon phase calculated. Weather is not checked' },
  temple: { name: "Solomon's Temple", kind: 'temple', side: 'near', visit: '1 hr', driveMins: 60, distance: 'In Aizawl', fee: 0, carExtra: 0, why: 'An easy first stop on the day you arrive.', watch: 'Kept off Sunday, when there are services', source: 'Drive time is a sample' },
  hmuifang: { name: 'Hmuifang', kind: 'meadow', side: 'south', visit: '2 hr', driveMins: 160, distance: '50 km south', fee: 250, carExtra: 1500, why: 'Grassland and cliffs, good for a slow picnic.', watch: 'Opposite direction to Reiek', source: 'Distance and drive time: Aizawl district website' },
  vantawng: { name: 'Vantawng Falls', kind: 'falls', side: 'south', visit: '1.5 hr', driveMins: 240, distance: 'Further south', fee: 350, carExtra: 1500, why: 'A tall waterfall past Hmuifang.', watch: 'Makes Saturday a long driving day', source: 'Drive time is a sample' },
}

/** Real restaurants. Prices are samples, and `stories` links to the people who wrote about them. */
export interface Eat { name: string; what: string; cost: number; why: string; watch?: string; stories: Story[]; /** Only makes sense when this place is in the plan. */ near?: PlaceId }

const ANTARA = { who: 'Antara Choudhury', when: 'Mar 2026', url: 'https://rangersofmountains.com/blogs/travel/best-restaurants-cafes-in-aizawl-where-to-eat-in-mizorams-capital-tried-tested/', site: 'rangersofmountains.com' }
const PRAKRITI = { who: 'Prakriti Arora', when: 'Visited Apr 2026', url: 'https://escapetolandscapes.com/2026/05/ultimate-first-timers-aizawl-champaimizoram-itinerary/', site: 'escapetolandscapes.com' }

export const EATS: Record<EatId, Eat> = {
  mizodiner: { name: 'Mizo Diner', what: 'Mizo food, dinner', cost: 400, why: 'Two travel bloggers name it for local food, and it has a vegetarian thali.', stories: [{ ...ANTARA, text: 'Lists pork, chicken, beef and vegetarian thalis.' }, { ...PRAKRITI, text: 'Recommends it for “authentic Mizo food”.' }] },
  gunners: { name: "Gunner's Inn", what: 'Mizo thali, lunch', cost: 250, near: 'reiek', why: "It's at Reiek, so lunch needs no extra drive.", watch: "Not on maps, and I couldn't confirm a vegetarian meal", stories: [{ ...ANTARA, text: 'Ate a full pork thali here on a Reiek trip.' }] },
  onlyplace: { name: 'TheOnlyPlace', what: 'Café', cost: 350, why: 'Most of Aizawl shuts on Sunday. This café is said to stay open.', watch: 'Only one blog says so. Call before you go', stories: [{ ...PRAKRITI, text: 'Calls it the “only cafe open on Sundays”.' }] },
  cafe1964: { name: '1964 Café', what: 'Coffee with a view', cost: 150, why: 'One traveller’s favourite café, for its coffee and its view of the city.', stories: [{ ...PRAKRITI, text: 'Picked it for “best coffee and best views of the city”.' }] },
  redpepper: { name: 'Red Pepper', what: 'Mizo and continental, dinner', cost: 450, why: 'A gentler start if Mizo food is new to you. It’s central too.', stories: [{ ...PRAKRITI, text: '“Mizo food with a more familiar taste.”' }, { ...ANTARA, text: 'The first restaurant they tried in Aizawl.' }] },
}

/** The rest of what there is to find, for people who want to explore. Real places, each with the page it came from. Food prices are samples. */
export interface Extra { name: string; group: 'see' | 'eat'; what: string; why: string; watch?: string; cost: number; stories: Story[] }
const DISTRICT = { who: 'Aizawl district', when: 'Official website', url: 'https://aizawl.nic.in/places-of-interest/', site: 'aizawl.nic.in' }
export const EXTRAS: Record<string, Extra> = {
  falkawn: { name: 'Falkawn village', group: 'see', what: 'Traditional village · 18 km south', why: 'Traditional Mizo houses you can walk through, with the chief’s house and the blacksmith’s.', cost: 20, stories: [{ ...DISTRICT, text: 'Lists it as a “typical Mizo village”, with a ₹20 entry fee.' }, { ...PRAKRITI, text: 'Calls it a must-do, and danced with local artists there.' }] },
  skywalk: { name: 'Aizawl Skywalk', group: 'see', what: 'Viewpoint', why: 'A hilltop spot with a wide view over the city.', cost: 0, stories: [{ ...PRAKRITI, text: 'A restaurant turned attraction, with excellent views.' }] },
  barabazar: { name: 'Bara Bazaar', group: 'see', what: 'Market in the city', why: 'The main market, good for a slow walk on the first day.', watch: 'Most shops close by 6 pm, and on Sunday', cost: 0, stories: [{ ...PRAKRITI, text: 'Suggests a stroll here on day one.' }] },
  kvparadise: { name: 'KV Paradise', group: 'see', what: 'Landmark in Aizawl', why: 'A marble memorial, often seen on the same day as Solomon’s Temple.', cost: 0, stories: [{ ...PRAKRITI, text: 'Saw it on a full-day taxi tour of the city.' }] },
  tamdil: { name: 'Tam Dil lake', group: 'see', what: 'Lake · about 110 km away', why: 'A quiet lake with hills on all sides.', watch: 'Takes most of a day, so something else has to go', cost: 0, stories: [{ ...PRAKRITI, text: 'Calls it serene, and worth it if you have extra time.' }, { ...DISTRICT, text: 'About 110 km from Aizawl, near Saitual.' }] },
  loft: { name: 'The Loft', group: 'eat', what: 'Continental food and drinks', why: 'An easy choice when some of you want a break from local food.', cost: 500, stories: [{ ...PRAKRITI, text: 'Recommends it for continental food and drinks.' }] },
  koris: { name: 'Kori’s', group: 'eat', what: 'Korean food', why: 'Korean food with a view over the valley. Two bloggers name it.', cost: 450, stories: [{ ...ANTARA, text: 'Had the pork dosirak, tofu katsu and seaweed soup.' }, { ...PRAKRITI, text: 'Picked it for Korean food.' }] },
  beans14: { name: '14Beans café', group: 'eat', what: 'Coffee with a view', why: 'Known for its coffee and its view of the valley.', watch: 'Usually shuts at about 7 pm', cost: 200, stories: [{ ...ANTARA, text: 'Excellent coffee, but it shuts earlier than Google says.' }] },
  secretplace: { name: 'The Secret Place Cafe', group: 'eat', what: 'Small café', why: 'A tiny place that is all about the coffee.', cost: 200, stories: [{ ...PRAKRITI, text: 'A hole-in-the-wall with great coffee.' }] },
  dawhkante: { name: 'Dawhkân Tê', group: 'eat', what: 'Café with board games', why: 'Good for a group, with board games and an arcade machine.', watch: 'Hard to find, so ask on the way', cost: 200, stories: [{ ...ANTARA, text: 'Has board games and an arcade machine.' }] },
  nameko: { name: 'Nameko', group: 'eat', what: 'Home-style food · Chanmari', why: 'Simple rice and pork, with a view of the valley.', cost: 300, stories: [{ ...ANTARA, text: 'Had home-style rice with pork.' }] },
  chopstyx: { name: 'Chopstyx', group: 'eat', what: 'Chinese, Korean and Western', why: 'A long menu in a garden setting, so everyone finds something.', cost: 400, stories: [{ ...ANTARA, text: 'Tried the fish and chips, grilled chicken and caramel pudding.' }] },
}

/** What three days can hold without rushing. */
export const FITS = { places: 5, eats: 4 }

export const SET_ASIDE = [
  { name: 'Tam Dil lake', reason: 'East of Aizawl, away from every other stop. It would take most of a day.' },
  { name: 'Phawngpui peak', reason: 'Too far south for a three-day trip.' },
  { name: '14Beans café', reason: "A blogger found it shuts by about 7 pm. You'd still be out for sunset." },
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
  skyline: { name: 'Skyline Suites', area: 'Zarkawt, Aizawl', double: 3600, triple: 4500, doubles: 6, triples: 2, bookable: true, check: 'listed', checkText: 'Listed, not confirmed yet', perks: ['Room heaters', 'City view'] },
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
  ac2: { name: 'AC 2 Tier', trip: 'Night train', fare: 2300, note: 'Wider berths with curtains', times: '7:00 pm to 8:30 am' },
  alliance: { name: 'Alliance Air', trip: 'Flight', fare: 6210, note: 'Direct, 1 hr 10 min to Lengpui airport', times: '11:00 am to 12:10 pm' },
  flight: { name: 'IndiGo', trip: 'Flight', fare: 7662, note: 'Direct, 1 hr 10 min to Lengpui airport', times: '12:20 pm to 1:30 pm' },
}
/**
 * Names and times from the published timetables, checked December 2026: etrain.info for 15609 and 15610,
 * trip.com for 9I 784. IndiGo's return time is not known, so its flight home uses the same time as a sample.
 */
export const JOURNEYS = {
  rail: { home: 'GHY', there: 'Sairang', code: 'SANG', out: { name: '15609 Guwahati–Sairang Express', takes: '13 hr 30 min' }, back: { name: '15610 Sairang–Guwahati Express', takes: '13 hr 30 min', leave: '7:00 pm', arrive: '8:30 am' } },
  air: { home: 'GAU', there: 'Lengpui', code: 'AJL', out: { name: 'Alliance Air 9I 783', takes: '1 hr 10 min' }, back: { name: 'Alliance Air 9I 784', takes: '1 hr 5 min', leave: '3:20 pm', arrive: '4:25 pm' } },
}
export const FLIGHT_SOURCE = 'https://www.cleartrip.com/flight-schedule/guwahati-aizawl-flights.html'

export const MEALS_PER_DAY = 500
export const PERMIT = 300

export const DATES: Record<DateId, { label: string; short: string; moon: string; stars: string; sunrise: string; sunset: string; days: string[] }> = {
  // 1 January 2027 is a Friday.
  ny: { label: '1–3 January', short: '1–3 Jan', moon: 'Moon rises after 1 am', stars: 'Dark evenings, good for stars', sunrise: '6:01 am', sunset: '4:43 pm', days: ['Thu 31 Dec', 'Fri 1 Jan', 'Sat 2 Jan', 'Sun 3 Jan', 'Mon 4 Jan'] },
  feb: { label: '5–7 February', short: '5–7 Feb', moon: 'Moon about 3% lit', stars: 'Dark sky, best for stars', sunrise: '5:58 am', sunset: '5:08 pm', days: ['Thu 4 Feb', 'Fri 5 Feb', 'Sat 6 Feb', 'Sun 7 Feb', 'Mon 8 Feb'] },
  jan: { label: '23–25 January', short: '23–25 Jan', moon: 'Moon almost full', stars: 'Too bright for stars', sunrise: '6:02 am', sunset: '4:59 pm', days: ['Fri 22 Jan', 'Sat 23 Jan', 'Sun 24 Jan', 'Mon 25 Jan', 'Tue 26 Jan'] },
}

/** How much more New Year costs than a usual weekend. Sample figures: no source gives real ones. */
export const PEAK = { stay: 2.5, car: 1.5, entry: 2 }
export const PEAK_STORY: Story = { who: 'India Today NE', when: 'Dec 2025', text: 'All hotels and homestays in Aizawl were sold out on Christmas Eve, and had been filling up since November.', url: 'https://www.indiatodayne.in/mizoram/story/mizoram-tourism-surges-139-percent-2024-new-railway-line-festive-season-boost-1323295-2025-12-28', site: 'indiatodayne.in' }

export const NAMES = ['Aarav', 'Meera', 'Kabir', 'Zoya', 'Dev', 'Lalit', 'Tara', 'Imran']

export const STARTER =
  "Six of us are free on New Year weekend, 1–3 January, with ₹5,000 to ₹10,000 each. We want to go to Aizawl from Guwahati. We love sunsets and stars, not long drives. Two are vegetarian."

// ---------- What the coordinator can ask for ----------

export const WISHES: Record<Wish, { label: string; short: string }> = {
  views: { label: 'Sunrise and sunset', short: 'sunrise and sunset' },
  stars: { label: 'Stargazing', short: 'stargazing' },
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
  /** The same estimate at New Year prices. */
  newYear?: number
  season: string
  offers: Wish[]
  stories: Story[]
}

export const DESTS: Record<DestId, Destination> = {
  aizawl: {
    name: 'Aizawl', state: 'Mizoram', line: 'A hill city, with cliffs, stars and a sunset ridge close by',
    journey: 'One night by train', journeyNote: 'You sleep through it, both ways', each: null, season: 'Dry and clear in winter', offers: ['views', 'stars', 'trek', 'falls', 'culture'],
    stories: [
      { who: 'Aravind Gundumane', when: 'Nov 2022', text: 'Had one clear, vivid evening, while others were misty or wet. Found almost everything shut on Sunday.', url: 'https://aravindgundumane.com/2022/11/best-places-to-visit-in-aizawl', site: 'aravindgundumane.com' },
      { who: 'Suvendu Rout', when: 'Visited Mar 2023', text: 'Ran out of time for Durtlang and listed it as the view to go back for.', url: 'https://stampedmoments.com/?p=26675', site: 'stampedmoments.com' },
    ],
  },
  nongjrong: {
    name: 'Nongjrong', state: 'Meghalaya', line: 'A village above a valley that fills with cloud at sunrise',
    journey: 'About 4 hours by road', journeyNote: 'Four hours back as well, in daylight', each: 6900, newYear: 8700, season: 'Best from October to May', offers: ['views', 'stars'],
    stories: [{ who: 'Outlook Traveller', when: 'Guide', text: 'A hilltop viewpoint about 60 km from Shillong, known for sunrise over a sea of clouds.', url: 'https://www.outlooktraveller.com/amp/story/destinations/india/a-guide-to-nongjrong-meghalayas-hidden-gem', site: 'outlooktraveller.com' }],
  },
  haflong: {
    name: 'Haflong', state: 'Assam', line: 'A quiet hill town around a lake',
    journey: '333 km by road', journeyNote: 'Or by train, through Lumding', each: 7900, newYear: 9400, season: 'Cloud over the town in the morning', offers: ['views'],
    stories: [{ who: 'Dima Hasao district', when: 'Official site', text: 'Lists the ways to reach Haflong by road and rail, with distances.', url: 'https://dimahasao.assam.gov.in/information-and-services/how-reach', site: 'dimahasao.assam.gov.in' }],
  },
}

/** Traveller accounts for single places. Places without one say so on the card. */
export const STORIES: Partial<Record<PlaceId, Story[]>> = {
  reiek: [{ who: 'Suraj Kumar Nath', when: 'Jun 2019', text: 'Went with eight college friends. The fog cleared at the top, and the wind was strong enough to take a cap.', url: 'https://rootsandleisure.com/?p=17018', site: 'rootsandleisure.com' }, { ...PRAKRITI, text: 'Found it easy to reach for everyone, and allows about 2 hours for the drive.' }],
  vantawng: [{ who: 'Aravind Gundumane', when: 'Nov 2022', text: 'The last 4 to 5 km is a narrow concrete road, and a tyre slipped off its edge. Nobody else was there.', url: 'https://aravindgundumane.com/2022/11/vantawng-and-tuirihiau-waterfalls-mizoram', site: 'aravindgundumane.com' }],
  temple: [{ who: 'Aravind Gundumane', when: 'Nov 2022', text: 'Found it calm, with twelve main doors.', url: 'https://aravindgundumane.com/2022/11/best-places-to-visit-in-aizawl', site: 'aravindgundumane.com' }],
  durtlang: [{ who: 'Suvendu Rout', when: 'Visited Mar 2023', text: 'Missed it, and listed it for next time because of the wide view.', url: 'https://stampedmoments.com/?p=26675', site: 'stampedmoments.com' }],
}

/**
 * Where each picture came from. To use your own, replace src/photos/<name>.jpg and
 * change its line here to your name.
 */
export const CREDITS: Record<string, { by: string; url?: string }> = {
  temple: { by: 'Photo: Amishjnu, CC0', url: 'https://commons.wikimedia.org/wiki/File:Solomon_Temple_Aizawl_2.jpg' },
}
export const creditFor = (name: string) => CREDITS[name] ?? { by: 'AI image' }
