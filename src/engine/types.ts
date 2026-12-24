export type PlaceId = 'reiek' | 'durtlang' | 'temple' | 'stars' | 'sunrise' | 'hmuifang' | 'vantawng'
export type StayId = 'hillcrest' | 'tlangview' | 'lodge'
export type CarId = 'hatch' | 'mid' | 'suv' | 'two'
export type TrainId = 'ac3' | 'sleeper' | 'flight'
export type DestId = 'aizawl' | 'nongjrong' | 'haflong'
export type Wish = 'views' | 'stars' | 'rest' | 'trek' | 'falls' | 'culture'
export type DateId = 'jan' | 'feb'
export type Piece = 'stay' | 'car' | 'train' | PlaceId
export type Stage = 'home' | 'meet' | 'chat' | 'where' | 'travel' | 'places' | 'compare' | 'stay' | 'plan' | 'dropout' | 'review' | 'booked'

export interface Member {
  id: string
  name: string
  role: 'coordinator' | 'helper' | 'viewer'
  /** Asked to help plan and waiting for the coordinator. */
  asksToHelp: boolean
  responded: boolean
  freeDates: DateId[]
  /** Private: other people only ever see that "one traveller's limit" is affected. */
  limit: number | null
  food: string
  /** Shared with the group, unlike the limit. */
  wishes: Wish[]
  /** Places this person has already visited. */
  been: DestId[]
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
  chatStep: 'empty' | 'understood' | 'replies' | 'dated'
  prompt: string
  /** What the coordinator asked for at the start. The choices made later are destination and date. */
  wants: { where: DestId[]; date: DateId | null; /** Details the person gave, rather than Clara filling them in. */ sure: string[] }
  destination: DestId | null
  pace: 'relaxed' | 'packed'
  date: DateId | null
  members: Member[]
  shortlist: PlaceId[]
  places: PlaceId[]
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
  /** The travel comparison has been shown, so going back to it skips the work. */
  travelSeen?: boolean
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
  /** Rupees per person above the lowest limit, 0 when everyone is within theirs. */
  gap: number
  blockedByLock?: string
}
