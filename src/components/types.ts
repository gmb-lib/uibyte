import type { Component } from 'vue'

import type { IconName } from './icons'
import type { StatusRole } from '../theme/tokens'

/**
 * How loudly a status pill renders. Volume, never meaning — the status role
 * carries the meaning. `soft` is the default derived pair; `solid` is the
 * loud form, for the one loudest thing on a row; `outline` is the quiet form.
 */
export type PillLook = 'soft' | 'solid' | 'outline'

/**
 * One choice in a tab strip.
 *
 * A disabled choice is **shown, never hidden**: drawn dimmed, announced as
 * unavailable and not activatable. Same posture as a locked navigation item —
 * a person may need to know a thing exists before they can ask for it, and an
 * absence says nothing at all.
 */
export interface TabItem {
  /** Stable identity for the choice, and what the host is told when it is made. */
  key: string
  /** The visible text. Already translated — the kit does no i18n. */
  label: string
  /**
   * Small chip drawn after the label, e.g. a count or a short note. Already
   * translated and already formatted; the kit neither counts nor formats.
   */
  tag?: string
  /** Drawn and announced, never activated. */
  disabled?: boolean
  /**
   * Where the choice leads, when the strip draws links (`linkComponent` on the
   * strip): handed to that component as it is — `{ to: … }` for a router link,
   * `{ href: … }` for an anchor.
   */
  linkProps?: Record<string, unknown>
}

/**
 * The glyphs the navigation icon can draw, named for the shape.
 *
 * A narrow slice of the package's set: a sidebar wants a handful of
 * unmistakable marks, and offering all of them there would invite a navigation
 * drawn in beakers. Every name here is drawn from the same geometry as
 * `Icon` — one glyph, one definition.
 */
export type NavIconName = Extract<
  IconName,
  'grid' | 'doc' | 'pen' | 'plus' | 'shield' | 'mail' | 'clock' | 'people' | 'lock' | 'gear'
>

/**
 * One glyph offered by a picker: which one, and what to call it.
 *
 * The label is a finished, already-translated string — this package does no
 * i18n, and its own names are English shape words rather than anything to put
 * in front of somebody. An empty `name` means "no glyph".
 */
export interface IconPickerOption {
  name: IconName | ''
  label: string
}

/**
 * One navigation destination.
 *
 * There is no router here on purpose. A host passes whichever link component it
 * already uses through `linkComponent`, and `linkProps` is handed to it
 * untouched — so a routed application gets real routed links, active states and
 * all, and the kit stays free of a routing dependency it would then impose on
 * every consumer.
 */
export interface NavItem {
  /** Stable identity for the item. */
  key: string
  /** The visible text. Already translated — the kit does no i18n. */
  label: string
  icon: NavIconName
  /** Props handed verbatim to the link component, e.g. `{ to: { name: 'home' } }`. */
  linkProps?: Record<string, unknown>
  /**
   * A locked destination is shown, never hidden: drawn dimmed with a lock
   * glyph, stripped of navigation, and announced as unavailable. For a
   * capability a person may see exists but cannot open — an area their role
   * does not reach, or a module not part of their plan.
   */
  locked?: boolean
  /**
   * Small uppercase chip rendered after the label, e.g. an access level or an
   * availability note. Already translated.
   */
  tag?: string
  /**
   * Kept in the phone's bottom bar when the bar cannot hold every destination
   * (see `ShellLabels.more`). At most four count, in menu order; with none
   * marked, the bar keeps the first four.
   */
  bar?: boolean
  /**
   * A shorter name for the phone's bottom bar, where a place is narrow and a long label is cut. The menu keeps
   * `label`. Absent, the bar shows `label`.
   */
  barLabel?: string
  /**
   * Draws a small dot after the name, for something there the person has not seen. The host says
   * when; give `ShellLabels.dot` too, so that a reader hears it. A locked item draws none.
   */
  dot?: boolean
}

/** A labelled group of navigation destinations. */
export interface NavGroup {
  /** Stable identity for the group. */
  key: string
  /** The visible group label, drawn as a small uppercase eyebrow. Already translated. */
  label: string
  items: NavItem[]
  /**
   * Stands at the bottom of the menu, above the sidebar footer, instead of in the navigation
   * above: its entries drawn by name only, and none of them in the phone's bottom bar unless
   * marked `bar`.
   */
  pinned?: boolean
}

/** A link component, or the name of an intrinsic element. Defaults to `a`. */
export type LinkComponent = Component | string

/**
 * The way to a step: an address outside the application (`href`, drawn as a
 * plain anchor) or a place inside it (`linkProps`, handed as they are to the
 * card's link component). One or the other, never both.
 */
export type StepAction =
  | { label: string; href: string; linkProps?: never }
  | { label: string; linkProps: Record<string, unknown>; href?: never }

/** One step of a `StepsCard`. All text is already translated. */
export interface StepItem {
  /** Stable identity for the step, also written on its element as `data-step`. */
  key: string
  title: string
  text: string
  /** Whether the step is finished. The first that is not is the one to do now. */
  done: boolean
  /** The way to the step; drawn only while it is the one to do now. */
  action?: StepAction
}

/**
 * Every piece of text the shell renders. Supplied already translated: the kit
 * does no i18n, so a host keeps one translation system instead of configuring a
 * second one inside a dependency.
 */
export interface ShellLabels {
  /** Bypass-block text, for keyboard and assistive-technology users. */
  skipToContent: string
  /** Accessible name for the control that opens the drawer. */
  openMenu: string
  /** Accessible name for the drawer itself. */
  menu: string
  /** Accessible name for the drawer's close control. */
  close: string
  /** Accessible name for the primary navigation landmark. */
  primaryNav: string
  /** Small uppercase label above the sidebar navigation. Optional. */
  section?: string
  /**
   * Announced after a locked item's name, for assistive technology
   * (e.g. "not available"). Optional but recommended when any item is locked.
   */
  locked?: string
  /**
   * Announced after the name of an item that carries a dot (e.g. "unread"). Optional, but give it
   * whenever any item has `dot`: without it the mark is for the eye only.
   */
  dot?: string
  /**
   * The words of the bottom bar's last place when there are more than five
   * destinations: the bar keeps four and this place opens the menu with every
   * one. Without it the bar draws every destination, however many.
   */
  more?: string
}

/**
 * One row of a diff list: a keyed thing, what happens to it, and why.
 *
 * Every word is the host's, finished and translated — the status's own words
 * included, because the same role reads "added" in one list and "applied" in
 * another. The role only tones the pill.
 */
export interface DiffRow {
  /** What the row is about, drawn in mono — e.g. an item's key. */
  key: string
  /**
   * The thing's name, when it has one a person knows it by. The row is then drawn
   * by name, with the key after it, quieter.
   */
  label?: string
  /** Which part of the group the row belongs to, when the group has parts. */
  part?: string
  /** Which role tones the row's pill. */
  status: StatusRole
  /** The pill's words. */
  statusLabel: string
  /** Why, or what moves. A row without one draws a dash no reader hears. */
  detail?: string
  /** Kept behind the group's fold until it is opened — e.g. rows that do not change. */
  folded?: boolean
  /** Drawn marked, in its own role's tint, for a row a reader must not miss. */
  marked?: boolean
}

/** A titled group of rows in a diff list, e.g. one section of a document. */
export interface DiffGroup {
  /** Stable identity for the group. */
  key: string
  /** The group's heading. */
  title: string
  /** A short status for the whole group, drawn as a pill beside the title. */
  badge?: string
  /** Which role tones the badge. */
  badgeStatus?: StatusRole
  /** A count or summary after the title, already formatted — e.g. "5 changes". */
  summary?: string
  /** A sentence under the title, e.g. why a group has no rows. */
  note?: string
  /**
   * The fold toggle's words, e.g. "38 unchanged". Drawn only when a row is
   * folded; the kit neither counts nor pluralises, so the host says it.
   */
  foldedLabel?: string
  rows: DiffRow[]
}

/**
 * Where a read stands when it has nothing to show yet, or never will.
 *
 * Three values in one field, so that an empty answer and a failed one can never
 * be drawn as each other: "nothing here" said of a read that failed is a wrong
 * answer, not a quiet one.
 */
export type ReadState = 'loading' | 'empty' | 'failed'

/**
 * The one way back a page header offers: the destination's name, and the props
 * handed untouched to the host's link component, e.g. `{ to: { name: 'list' } }`.
 */
export interface BackLink {
  /** The name of where it leads, already translated. The arrow is drawn, not written. */
  label: string
  linkProps?: Record<string, unknown>
}

/**
 * One thing a suggesting field proposes under the typed text.
 *
 * The host gives the list already filtered and in the order to show; the field never filters
 * or sorts it. The id is what the host is told when it is taken; a person sees the label and
 * the hint. Already translated.
 */
export interface SuggestMatch {
  /** Stable identity, and what the host is told when this is taken. */
  id: string
  /** The name drawn for it. */
  label: string
  /** A quiet line under the name, in muted text. */
  hint?: string
}

/**
 * One thing a find field can offer.
 *
 * The key is what the host is told when it is chosen; the person sees only the
 * label and the note. A key is never shown and never typed.
 */
export interface FindOption {
  /** Stable identity, and what the host is told when this is chosen. */
  key: string
  /** The name a person finds it by. Already translated. */
  label: string
  /** A quiet line beside the name — e.g. what someone already holds. Found by too. */
  note?: string
  /** Shown and announced, never chosen — e.g. someone who has left. */
  disabled?: boolean
  /**
   * A glyph from the package's set, drawn before the name in the list and in the
   * box once chosen. For the eye only: the name carries the meaning. A plain
   * string, like `Icon`'s name, because it is usually data the host has stored —
   * a name this version does not know draws nothing and keeps no room for itself.
   */
  icon?: string
}

/**
 * One column of a list table, or of a list whose rows hold controls — the two
 * share one grid, so a column means the same in both.
 *
 * How it folds is said by its priority, because a list shown beside something
 * else is narrow on any screen and the table has to decide from its own width:
 * 1 — the title: always shown, on a line of its own when the table is narrow;
 * 2 — the default: shown, and drawn in the line under the title when narrow;
 * 3 — shown only while the table is wide.
 */
export interface ListColumn {
  /** Stable identity, and the row field drawn when no cell slot is given. */
  key: string
  /** The header's words. Empty for a column the eye needs no word over, such as one holding an act. */
  label: string
  /** The column's track in the row's grid, e.g. `'76px'` or `'minmax(240px,2fr)'`. */
  width?: string
  priority?: 1 | 2 | 3
  /** The header offers to sort by it; the host does the sorting. */
  sortable?: boolean
  /** Drawn at the end of its cell — a number, a date. */
  end?: boolean
}

/** Which column a list is sorted by, and which way. */
export interface ListSort {
  key: string
  direction: 'ascending' | 'descending'
}

/** One count that is also a filter. */
export interface CountItem {
  /** Stable identity, and what the host is told when it is chosen. */
  key: string
  /** The words. */
  label: string
  /** The count, already formatted — the kit neither counts nor formats. */
  count?: string
  /** A dot in a status role's colour beside the words. Tone only: the words carry it. */
  status?: StatusRole
}

/** One choice in a menu. */
export interface MenuItem {
  /** Stable identity, and what the host is told when it is chosen. */
  key: string
  /** The words. */
  label: string
  /** Shown and announced, never chosen. */
  disabled?: boolean
  /**
   * The language the words are in, when it differs from the page's — e.g. each
   * language named in itself — so a reader pronounces them right.
   */
  lang?: string
  /**
   * A short word drawn after the words, small and quiet — e.g. "everyone here".
   * In the page's language, not the item's, and heard as part of its name.
   * Already translated.
   */
  note?: string
}

/** One row of a `ChoiceRows` list. */
export interface ChoiceRow {
  /** Stable identity, and what the host is told when the row is pressed. Two rows may share words and never share a key. */
  key: string
  /** The row's words. Already translated — the kit does no i18n. */
  label: string
}

/** One place a `ScopeMenu` offers. */
export interface ScopeOption {
  /** Stable identity, and what the host is told when it is chosen. */
  key: string
  /** The words. Already translated. */
  label: string
}

/** One language an application carries, named in itself: `{ code: 'lv', name: 'Latviešu' }`. */
export interface LanguageOption {
  /** The code the host uses for it, and the `lang` it is marked with. */
  code: string
  /** Its own name for itself. */
  name: string
  /**
   * A short word drawn after its name, in the page's language — e.g. marking the
   * language everyone here has. Already translated.
   */
  note?: string
}

/** One line of a day list: when, what, and where it happened. */
export interface DayLine {
  /** Stable identity. */
  key: string
  /** The time of day, already formatted. */
  time?: string
  /** What happened, as a sentence. A `line` slot can draw it richer. */
  text?: string
  /** Where, or by whom — drawn quiet beside it. */
  where?: string
  /** Drawn on a band, for a line of another kind — e.g. one a service wrote, not a person. */
  marked?: boolean
}

/** The lines of one day, under its heading. */
export interface DayGroup {
  /** Stable identity, e.g. the date. */
  key: string
  /** The day's heading, already worded: "Today", "Tuesday 6 October". */
  heading: string
  lines: DayLine[]
}

/**
 * What the line that reports an act says, as far as its tone is concerned.
 *
 * - `done` — an act the person finished; drawn green and announced politely.
 * - `refused` — an act that was turned down; drawn red and announced at once.
 * - `notice` — something that happened to the person, neither an act they finished nor a
 *   refusal (their access to a place ended, say); drawn amber and announced politely.
 */
export type ActOutcome = 'done' | 'refused' | 'notice'

/** One country an identity code field offers: its two-letter code, and its name. */
export interface CountryOption {
  /** The two-letter code the field is told when it is chosen, e.g. `'LV'`. */
  code: string
  /** The country's name, in the reader's language. Already translated — the kit names no country. */
  label: string
}

/**
 * A group of countries in an identity code field's choice. A group with a label is
 * drawn under it as a heading the reader can see and hear; a group without one draws
 * its countries plainly, so a host offering a few countries passes one group and no
 * label.
 */
export interface CountryGroup {
  /** Stable identity for the group. */
  key: string
  /** The group's heading. Already translated. */
  label?: string
  countries: CountryOption[]
}

/**
 * One choice in a segmented choice — one of a few ways, all of them in view.
 *
 * A disabled option is **shown, never hidden**: drawn dimmed, announced as
 * unavailable, stepped over by the arrow keys and never chosen.
 */
export interface SegmentedOption {
  /** Stable identity for the choice, and what the host is told when it is made. */
  key: string
  /** The visible words. Already translated — the kit does no i18n. */
  label: string
  /** Drawn and announced, never chosen. */
  disabled?: boolean
}

/** The column headings a diff list draws, already translated. */
export interface DiffColumns {
  part: string
  key: string
  status: string
  detail: string
}

/**
 * One row of a `NoticeBell`'s list: something that happened, as the host words it.
 *
 * Every string is finished and translated. The row reads: the strong words, then
 * the sentence; a second line of up to three parts, or the line said instead of
 * them when the thing can no longer be shown; and the time.
 */
export interface NoticeRow {
  /** Stable identity, and what the host is told when the row is opened. */
  id: string
  /** Drawn marked until the host says otherwise. */
  unread?: boolean
  /** A glyph from the package's set; a name it does not know draws an empty well. */
  icon: string
  /** The words drawn heavy at the start of the sentence — usually who. */
  strong: string
  /** What happened, after the strong words. */
  sentence: string
  /** The second line's first part, drawn in mono — a number or a code. */
  mono?: string
  /** The second line's main part — a name. */
  main?: string
  /** The second line's last part, after a middle dot — where it belongs. */
  muted?: string
  /**
   * Said instead of the whole second line when the thing may no longer be shown.
   * A row with it draws none of `mono`, `main` and `muted`, and cannot be opened.
   */
  gone?: string
  /** When, already worded. */
  time: string
  /** `false`: the row is plain text — no button, nothing to focus. */
  openable?: boolean
}

/** A headed group of rows in a `NoticeBell`'s list. */
export interface NoticeGroup {
  /** Stable identity for the group. */
  key: string
  /** The group's heading. Already translated. */
  heading: string
  /** A group with no rows is not drawn. */
  rows: NoticeRow[]
}

/** One choice in a `SelectField`. */
export interface SelectOption {
  /** What the host is told when it is chosen. */
  value: string
  /** The visible words. Already translated — the kit does no i18n. */
  label: string
  /** Drawn and announced as unavailable, never chosen. */
  disabled?: boolean
}
