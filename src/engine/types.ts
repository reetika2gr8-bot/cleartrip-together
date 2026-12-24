export type PlaceId = 'reiek' | 'durtlang' | 'temple' | 'stars' | 'sunrise' | 'hmuifang' | 'vantawng'
/** Restaurants and cafés. */
export type EatId = 'mizodiner' | 'gunners' | 'onlyplace' | 'cafe1964' | 'redpepper'
export type StayId = 'hillcrest' | 'tlangview' | 'skyline' | 'lodge'
export type CarId = 'hatch' | 'mid' | 'suv' | 'two'
export type TrainId = 'ac3' | 'sleeper' | 'ac2' | 'alliance' | 'flight'
export type DestId = 'aizawl' | 'nongjrong' | 'haflong'
export type Wish = 'views' | 'stars' | 'trek' | 'falls' | 'culture'
export type DateId = 'ny' | 'jan' | 'feb'
export type Piece = 'stay' | 'car' | 'train' | PlaceId
export type Stage = 'home' | 'meet' | 'chat' | 'where' | 'budget' | 'places' | 'route' | 'ask-places' | 'next-travel' | 'travel' | 'ask-travel' | 'next-stay' | 'stay' | 'ask-stay' | 'plan' | 'dropout' | 'review' | 'booked'

/** The three points where friends look before anything is settled. */
export type Topic = 'places' | 'travel' | 'stay'

/** A stop somebody in the group added. */
export interface OwnStop { id: string; name: string; by: string; group: 'see' | 'eat'; cost: number }

/** What friends said about one part. `loves` lists who loves each stop. */
export interface Review { ok: string[]; ideas: Idea[]; loves?: Record<string, string[]> }

/** A change a friend would like. The coordinator decides. */
export interface Idea {
  id: number
  who: string
  /** `own` is anything outside Clara's picks: from the wider list, or typed in by a person. */
  kind: 'place' | 'eat' | 'ride' | 'stay' | 'own'
  item: string
  group?: OwnStop['group']
  /** The friend wants this taken out. */
  drop?: boolean
  note: string
  state: 'open' | 'added' | 'declined'
}

export interface Member {
  id: string
  name: string
  role: 'coordinator' | 'helper' | 'viewer'
  /** Asked to help plan and waiting for the coordinator. */
  asksToHelp: boolean
  status: 'in' | 'left'
  approvedVersion: number
  seenVersion: number
}

export interface FeedItem {
  id: number
  who: string
  text: string
  delta?: number
  version: number
  /** Plan pieces this entry touched, used to highlight them on friends' phones. */
  pieces: string[]
}

export type AgentState = 'idle' | 'working' | 'needs' | 'done'

export interface Trip {
  version: number
  stage: Stage
  chatStep: 'empty' | 'understood'
  prompt: string
  /** Places the coordinator named, and which details they gave rather than Clara filling them in. */
  wants: { where: DestId[]; sure: string[] }
  /** The most each person should pay. One number for the whole group, set by the coordinator. */
  budget: number | null
  /** The lower end of the budget range. Both ends move in steps of ₹5,000. */
  budgetFrom: number
  wishes: Wish[]
  food: string[]
  /** Places some of the group have already visited. */
  been: DestId[]
  /** Friends have the link and can follow along. */
  shared: boolean
  destination: DestId | null
  pace: 'relaxed' | 'packed'
  date: DateId | null
  members: Member[]
  places: PlaceId[]
  eats: EatId[]
  own?: OwnStop[]
  /** Journeys and stays being compared. The chosen ones are `train` and `stay`. */
  rides: TrainId[]
  stays: StayId[]
  /** What friends said at each review. A missing topic has not been sent yet. */
  reviews: Partial<Record<Topic, Review>>
  /** What someone asked Clara to look for before the journeys and the hotels. */
  seek?: { travel?: string; stay?: string }
  /** How many seconds Clara worked on each step. A step with a time is not run again. */
  thought: Record<string, number>
  planName: string
  stay: StayId
  rooms: { doubles: number; triples: number }
  car: CarId
  train: TrainId
  buffer: number
  locks: Piece[]
  soldOut: StayId[]
  /** Stays that have answered the agent's questions about rooms. */
  stayOk: StayId[]
  dropoutDone: boolean
  booking: { train: 'none' | 'held'; stay: 'none' | 'held' }
  askedToConfirm: boolean
  /** The stay is being asked about a new room mix, so its last confirmation no longer counts. */
  rechecking: boolean
  feed: FeedItem[]
  /** What the agent is doing on the coordinator's phone, so friends can see it too. */
  work?: { state: AgentState; text: string }
}

export interface CostLine {
  key: string
  label: string
  detail: string
  total: number
  shared: boolean
  bookable: boolean
}

export interface DiffRow {
  key: string
  label: string
  before: string
  after: string
}

export interface Proposal {
  base: Trip
  next: Trip
  title: string
  reason: string
  feedText: string
  changed: DiffRow[]
  unchanged: string[]
  before: number
  after: number
  /** Rupees per person above the budget, 0 when it fits. */
  gap: number
  blockedByLock?: string
}
