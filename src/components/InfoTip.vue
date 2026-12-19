<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'

// A small round "i" beside a label that opens a longer description in a floating panel.
//
// It is a disclosure, not a tooltip: the description is a few sentences a person may want to
// read slowly, select or come back to, and it opens on a press, which a tooltip never does.
// So the button carries `aria-expanded` and `aria-controls`, and the panel is plain content
// that a reader can reach by moving on from the button. The panel stays in the page, hidden
// while closed, so the button's reference always points at something.
//
// The panel is drawn in the browser's top layer (a manual popover), so no ancestor that scrolls,
// hides its overflow, is transformed or stacks above it can cut or cover it. It does not move in
// the page to get there: it stays right after its button, inside whatever holds the two, so the
// reading order is kept, a modal dialog counts it as its own, and a press on it is not a press
// outside that dialog. It is placed from the button's rectangle and follows it while open. Where a
// browser has no popover support the panel is still fixed to the window, without the top layer.
//
// It opens on the pointer being over it, on keyboard focus and on a press (the only way on a
// touch screen). Opened by the pointer, it closes when the pointer leaves, after a short delay
// so the pointer can cross into the panel and the text can be selected. Opened by a press, it
// stays open when the pointer leaves. Either way it closes on the button losing focus, on
// Escape (focus staying on the button), on a second press and on a press anywhere outside.
//
// The description is the default slot, so the host can mark words in another language or set
// a paragraph break; the `label` (the button's accessible name) is the host's finished,
// translated words.
const props = defineProps<{
  /** The button's accessible name, e.g. "About this setting". Already translated. */
  label: string
}>()

const LEAVE_DELAY_MS = 150
const EDGE = 8

const uid = useId()
const panelId = `${uid}-panel`
const open = ref(false)
// A press makes it stay until a second press, whatever the pointer does after.
const pinned = ref(false)
const pointerInside = ref(false)
const root = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const left = ref(0)
const top = ref(0)
const above = ref(false)
// Whether the panel is in the top layer now.
let raised = false
let leaveTimer: ReturnType<typeof setTimeout> | undefined

function clearLeave(): void {
  if (leaveTimer !== undefined) clearTimeout(leaveTimer)
  leaveTimer = undefined
}

function show(): void {
  clearLeave()
  if (open.value) return
  open.value = true
  follow()
  // Once the panel is no longer hidden: into the top layer, then placed, before anything is painted.
  void nextTick(() => {
    raise()
    place()
  })
}

function hide(): void {
  clearLeave()
  unfollow()
  lower()
  open.value = false
  pinned.value = false
}

function raise(): void {
  const el = panel.value
  if (!el || !open.value || raised || typeof el.showPopover !== 'function') return
  el.showPopover()
  raised = true
}

function lower(): void {
  if (!raised) return
  panel.value?.hidePopover()
  raised = false
}

// The panel is placed against the window, so it has to be placed again whenever the button may
// have moved in it: a scroll of the window or of anything around the button (heard on the way
// down, since a scroll does not bubble), and a change of the window's size.
function follow(): void {
  window.addEventListener('scroll', place, { capture: true, passive: true })
  window.addEventListener('resize', place)
}

function unfollow(): void {
  window.removeEventListener('scroll', place, { capture: true })
  window.removeEventListener('resize', place)
}

// Below the button and lined up with its left edge; moved left or right as far as it takes to stay
// inside the window; above the button when its bottom would pass the window's bottom edge and
// there is more room above the button than below it.
function place(): void {
  const el = panel.value
  const anchor = root.value
  if (!el || !anchor || !open.value) return
  const a = anchor.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  const width = document.documentElement.clientWidth || window.innerWidth
  const height = document.documentElement.clientHeight || window.innerHeight
  above.value = a.bottom + r.height > height - EDGE && a.top > height - a.bottom
  left.value = Math.max(EDGE, Math.min(a.left, width - EDGE - r.width))
  top.value = above.value ? a.top - r.height : a.bottom
}

function onEnter(): void {
  pointerInside.value = true
  show()
}
function onLeave(): void {
  pointerInside.value = false
  clearLeave()
  // A press keeps it open until the second press, whatever the pointer does after.
  if (pinned.value) return
  leaveTimer = setTimeout(() => {
    leaveTimer = undefined
    hide()
  }, LEAVE_DELAY_MS)
}
function onFocus(): void {
  show()
}
function onBlur(): void {
  // Text in the panel is being selected with the pointer: focus has left the button, not the tip.
  if (pointerInside.value) return
  hide()
}
function onPress(): void {
  if (open.value && pinned.value) {
    hide()
    return
  }
  show()
  pinned.value = true
}
function onKeydown(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || !open.value) return
  hide()
  root.value?.querySelector('button')?.focus()
}
function onOutside(e: Event): void {
  if (!open.value) return
  if (root.value && e.target instanceof Node && root.value.contains(e.target)) return
  hide()
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('pointerdown', onOutside)
})
onBeforeUnmount(() => {
  clearLeave()
  unfollow()
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('pointerdown', onOutside)
})

// The pressable box is 24 x 24 px (the minimum target size); the drawn circle inside it is 18 px,
// and the negative margin gives the 3 px back so the box does not push the label away.
const button =
  '-m-[3px] inline-flex h-6 w-6 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-focus'
const circle =
  'inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border text-[12px] font-semibold italic leading-none'
const buttonClosed = 'border-muted-strong bg-surface text-muted-strong hover:border-ink hover:text-ink'
const buttonOpen = 'border-ink bg-ink text-surface'
</script>

<template>
  <span ref="root" class="relative inline-flex align-middle" @mouseenter="onEnter" @mouseleave="onLeave">
    <button
      type="button"
      :aria-label="props.label"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="panelId"
      :class="button"
      @click="onPress"
      @focus="onFocus"
      @blur="onBlur"
    >
      <span aria-hidden="true" :class="[circle, open ? buttonOpen : buttonClosed]">i</span>
    </button>
    <!-- The padding is the gap between button and panel, on whichever side it opens, so the pointer never crosses dead space. -->
    <!-- The popover's own looks from the browser (centred, bordered, filled, clipping) are all taken off. -->
    <div
      v-show="open"
      :id="panelId"
      ref="panel"
      popover="manual"
      class="fixed inset-auto z-50 m-0 w-max overflow-visible border-0 bg-transparent p-0"
      :class="above ? 'pb-1.5' : 'pt-1.5'"
      :style="{ left: `${left}px`, top: `${top}px` }"
    >
      <div
        class="w-max max-w-[min(440px,calc(100vw-32px))] whitespace-normal rounded-[10px] bg-console px-3.5 py-2.5 text-left text-[13px] font-normal not-italic leading-relaxed text-console-text shadow-console"
      >
        <slot />
      </div>
    </div>
  </span>
</template>
