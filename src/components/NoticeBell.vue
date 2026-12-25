<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

import BellButton from './BellButton.vue'
import NoticePanel from './NoticePanel.vue'
import type { NoticeGroup, ReadState } from './types'

// A bell with a number, and the list it opens. One component, because opening,
// closing and focus are a matter between the two.
//
// The panel stays right after the button in the page, so the reading and Tab
// order are kept, and is drawn in the browser's top layer (a manual popover):
// a top bar that blurs what is under it holds its fixed descendants inside
// itself and stacks them with itself, and the top layer is outside both. Where a
// browser has no popover support the panel is only fixed, and such a bar would
// displace it.
//
// With room it hangs under the button, their right edges in line, and the page
// stays usable. In a window narrower than 640px it covers the window, says it is
// modal, and everything else in the page is made inert.
//
// Opening moves focus into the panel. Escape, the button, the close mark and
// opening a row close it and put focus back on the button; a press outside closes
// it and leaves focus to the press.
//
// The component fetches, counts and remembers nothing: what is new, what is read
// and what a row leads to are the host's.
withDefaults(
  defineProps<{
    /** How many are new. No number is drawn at 0 or `null` (not known). */
    count?: number | null
    /** The largest number drawn as it is; above it the badge reads "99+". */
    max?: number
    /** The button's whole accessible name, the number said in words. */
    label: string
    /** The panel's heading and its accessible name. */
    title: string
    /** Accessible name of the close mark, drawn only when the panel covers the window. */
    closeLabel: string
    /** Read out before an unread row. */
    unreadLabel: string
    /** The rows, under their headings. */
    groups?: NoticeGroup[]
    /** Said instead of the rows. Leave it out to draw them. */
    state?: ReadState
    /** Offer to mark all; the words are `markAllLabel`. */
    canMarkAll?: boolean
    markAllLabel?: string
    /** Given while there are older rows to ask for: the words of the button that asks. */
    olderLabel?: string
    /** While older rows are being read: the button is shown as unavailable and asks nothing. */
    olderBusy?: boolean
    emptyTitle?: string
    emptyText?: string
    loadingText?: string
    failedText?: string
    retryLabel?: string
  }>(),
  { count: null, max: 99, groups: () => [] },
)

const emit = defineEmits<{ open: [id: string]; markAll: []; older: []; retry: [] }>()

const open = defineModel<boolean>('open', { default: false })

const WIDTH = 400
const HEIGHT = 700
const EDGE = 12
const GAP = 5
const NARROW = 640

const panelId = `${useId()}-panel`
const root = ref<HTMLElement | null>(null)
const panel = ref<InstanceType<typeof NoticePanel> | null>(null)
const narrow = ref(false)
const box = ref({ left: 0, top: 0, width: WIDTH, maxHeight: HEIGHT })

const style = computed(() =>
  narrow.value
    ? { left: '0px', top: '0px' }
    : {
        left: `${box.value.left}px`,
        top: `${box.value.top}px`,
        width: `${box.value.width}px`,
        maxHeight: `${box.value.maxHeight}px`,
      },
)

// Set by a press outside, so that closing does not take focus from where it went.
let pressedAway = false
// Whether the panel is in the top layer now.
let raised = false
// What this component made inert, so that it gives back only that.
let held: Element[] = []

const element = (): HTMLElement | null => (panel.value?.$el as HTMLElement | undefined) ?? null
const button = (): HTMLButtonElement | null => root.value?.querySelector('button') ?? null

// Everything beside the panel and beside each of its ancestors.
function hold(): void {
  release()
  let node = element()
  while (node && node !== document.body && node.parentElement) {
    for (const other of Array.from(node.parentElement.children)) {
      if (other === node || other.hasAttribute('inert')) continue
      other.setAttribute('inert', '')
      held.push(other)
    }
    node = node.parentElement
  }
}

function release(): void {
  for (const el of held) el.removeAttribute('inert')
  held = []
}

const viewportWidth = (): number => document.documentElement.clientWidth || window.innerWidth

function place(): void {
  const anchor = root.value
  if (!anchor || !open.value) return
  const a = anchor.getBoundingClientRect()
  const vw = viewportWidth()
  const vh = document.documentElement.clientHeight || window.innerHeight
  const width = Math.min(WIDTH, vw - 2 * EDGE)
  const top = a.bottom + GAP
  box.value = {
    width,
    top,
    left: Math.max(EDGE, Math.min(a.right - width, vw - EDGE - width)),
    maxHeight: Math.max(0, Math.min(HEIGHT, vh - top - EDGE)),
  }
}

function onResize(): void {
  const next = viewportWidth() < NARROW
  if (next !== narrow.value) {
    narrow.value = next
    if (next) {
      hold()
      if (!element()?.contains(document.activeElement)) element()?.focus({ preventScroll: true })
    } else {
      release()
    }
  }
  place()
}

// The button is inert while the panel covers the window, so it is given back first.
function dismiss(): void {
  release()
  button()?.focus({ preventScroll: true })
  open.value = false
}

function openRow(id: string): void {
  // Closed and focus settled before the host is told, so a host that moves focus
  // to what it opened has the last word.
  dismiss()
  emit('open', id)
}

function onPress(): void {
  if (open.value) dismiss()
  else open.value = true
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || e.defaultPrevented) return
  e.preventDefault()
  dismiss()
}

function onOutside(e: Event): void {
  if (root.value && e.target instanceof Node && root.value.contains(e.target)) return
  pressedAway = true
  open.value = false
}

function listen(): void {
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('pointerdown', onOutside, true)
  window.addEventListener('resize', onResize)
  window.addEventListener('scroll', place, { capture: true, passive: true })
}

function unlisten(): void {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('pointerdown', onOutside, true)
  window.removeEventListener('resize', onResize)
  window.removeEventListener('scroll', place, { capture: true })
}

async function opened(): Promise<void> {
  pressedAway = false
  narrow.value = viewportWidth() < NARROW
  place()
  listen()
  // Once the panel is no longer hidden: into the top layer, then focus.
  await nextTick()
  const el = element()
  if (!el || !open.value) return
  if (!raised && typeof el.showPopover === 'function') {
    el.showPopover()
    raised = true
  }
  if (narrow.value) hold()
  el.focus({ preventScroll: true })
}

// Runs before the panel is hidden, so where focus is can still be read. A host
// that closes it by its own act gets focus back on the button too.
function closed(): void {
  unlisten()
  release()
  const el = element()
  if (!pressedAway && el?.contains(document.activeElement)) button()?.focus({ preventScroll: true })
  pressedAway = false
  if (raised) el?.hidePopover()
  raised = false
}

watch(open, (now) => {
  if (now) void opened()
  else closed()
})

onMounted(() => {
  if (open.value) void opened()
})

onBeforeUnmount(() => {
  unlisten()
  release()
})
</script>

<template>
  <div ref="root" class="inline-flex shrink-0">
    <BellButton :count="count" :max="max" :label="label" :open="open" :controls="panelId" @press="onPress" />
    <NoticePanel
      v-show="open"
      :id="panelId"
      ref="panel"
      :style="style"
      :open="open"
      :narrow="narrow"
      :title="title"
      :close-label="closeLabel"
      :unread-label="unreadLabel"
      :groups="groups"
      :state="state"
      :can-mark-all="canMarkAll"
      :mark-all-label="markAllLabel"
      :older-label="olderLabel"
      :older-busy="olderBusy"
      :empty-title="emptyTitle"
      :empty-text="emptyText"
      :loading-text="loadingText"
      :failed-text="failedText"
      :retry-label="retryLabel"
      @open="openRow"
      @close="dismiss"
      @mark-all="emit('markAll')"
      @older="emit('older')"
      @retry="emit('retry')"
    />
  </div>
</template>
