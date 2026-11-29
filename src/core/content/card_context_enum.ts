// Source: Myriad_Ruin/src/cards/content/card_context_enum.gd

export enum CardType {
  ACTION = 0,
  PERSON = 1,
  DARK = 2,
  FACTION_FACE_UP = 3,
  CONTACT = 4,
  EMPTY = 5,
  ITEM = 6,
}

export enum TargetKind {
  SLOT = 0,
  FACTION_INTEL = 1,
  FACTION_PERSONNEL = 2,
  FACTION_DECK = 3,
  DECK = 4,
}

export enum ResolutionTiming {
  ON_COMMIT = 0,
  ON_RESOLVE = 1,
  ON_DRAW = 2,
  DELAYED = 3,
  NONE = 4,
}
