<script setup lang="ts">
import { computed, toRaw } from 'vue'
import NavEntry from './NavEntry.vue'
import type { LinkComponent, NavGroup, NavItem } from './types'

// The inside of the sidebar: an optional brand row, the primary navigation —
// flat, or in labelled groups — and a footer the host fills.
//
// The console background is supplied by whatever wraps this — the desktop aside
// or the drawer panel — so this stays presentation-only. Every navigable item
// emits `navigate`, which is how the drawer knows to close itself.
//
// A locked item is shown, never hidden: dimmed, marked with a lock glyph, and
// stripped of navigation. Someone should be able to see a capability exists
// even when they cannot open it.
//
// The footer is a slot rather than built-in content: what sits at the bottom of
// a sidebar is always product-specific (a signed-in identity, a notice, a
// support link), and the moment this component picks one it stops fitting the
// next application. The `extra` slot is the same idea for content that belongs
// between the navigation and the footer, and `top` for a line that belongs
// directly under the brand and above the navigation — where the person is, say.
// Nothing is drawn around `top`: the frame that passes it also gives it its room.
//
// A group marked `pinned` leaves the navigation above and stands at the bottom, over the footer:
// a small corner of its own (help, what is new), each group a landmark named by its label, its
// entries drawn by name only.
const props = withDefaults(
  defineProps<{
    /** Flat navigation. Ignored when `groups` is supplied. */
    items?: NavItem[]
    /** Grouped navigation, each group under its own eyebrow label. */
    groups?: NavGroup[]
    /** Component used to render each item. Defaults to a plain anchor. */
    linkComponent?: LinkComponent
    /** Class applied by the link component to the active item. */
    activeClass?: string
    /** Small uppercase label above a flat navigation. Omit to hide it. */
    sectionLabel?: string
    /** Accessible name for the navigation landmark. */
    navLabel: string
    /** Announced after a locked item's name, for assistive technology. */
    lockedLabel?: string
    /** Announced after the name of an item that carries a dot. */
    dotLabel?: string
    /** Drop the brand row when the wrapper draws its own. */
    hideBrand?: boolean
  }>(),
  {
    items: () => [],
    linkComponent: 'a',
    activeClass: 'bg-white/[0.07] !text-white',
    hideBrand: false,
  },
)

const emit = defineEmits<{ navigate: [item: NavItem] }>()

// Unwrapped before it is rendered: a component reaching `<component :is>` as a
// reactive proxy makes Vue warn, and the host should not have to know to call
// markRaw on something it is only handing over to be rendered.
const link = computed(() => toRaw(props.linkComponent))

// One rendering path: a flat list is a single group carrying the section label.
const sections = computed<NavGroup[]>(() =>
  props.groups?.length
    ? props.groups
    : [{ key: 'nav', label: props.sectionLabel ?? '', items: props.items }],
)
const scrolling = computed(() => sections.value.filter((group) => !group.pinned))
const pinned = computed(() => sections.value.filter((group) => group.pinned))
</script>

<template>
  <div class="flex h-full w-full flex-col px-3.5 pb-[18px]" :class="hideBrand ? 'pt-2' : 'pt-[18px]'">
    <div v-if="!hideBrand" class="pb-3">
      <slot name="brand" />
    </div>

    <slot name="top" />

    <nav v-if="scrolling.length" class="flex flex-col gap-[3px]" :aria-label="navLabel">
      <template v-for="(group, groupIndex) in scrolling" :key="group.key">
        <p
          v-if="group.label"
          class="pb-2 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.12em] text-muted-strong"
          :class="groupIndex > 0 ? 'pt-5' : ''"
        >
          {{ group.label }}
        </p>

        <NavEntry
          v-for="item in group.items"
          :key="item.key"
          :item="item"
          :link-component="link"
          :active-class="activeClass"
          :locked-label="lockedLabel"
          :dot-label="dotLabel"
          @navigate="(entry) => emit('navigate', entry)"
        />
      </template>
    </nav>

    <slot name="extra" />

    <div class="mt-auto flex flex-col gap-3 pt-5">
      <nav
        v-for="group in pinned"
        :key="group.key"
        :data-nav-group="group.key"
        class="flex flex-col gap-[3px]"
        :aria-label="group.label || navLabel"
      >
        <p
          v-if="group.label"
          class="pb-1.5 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.12em] text-muted-strong"
        >
          {{ group.label }}
        </p>
        <NavEntry
          v-for="item in group.items"
          :key="item.key"
          plain
          :item="item"
          :link-component="link"
          :active-class="activeClass"
          :locked-label="lockedLabel"
          :dot-label="dotLabel"
          @navigate="(entry) => emit('navigate', entry)"
        />
      </nav>
      <slot name="footer" />
    </div>
  </div>
</template>
