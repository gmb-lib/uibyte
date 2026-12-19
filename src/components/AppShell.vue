<script setup lang="ts">
import { computed, defineAsyncComponent, ref, toRaw } from 'vue'
import NavIcon from './NavIcon.vue'
import SidebarContent from './SidebarContent.vue'
import type { LinkComponent, NavGroup, NavItem, ShellLabels } from './types'

// The application frame: a console sidebar on the left, a translucent top bar,
// the page below it, and — on small screens — a bottom tab bar plus a drawer.
//
// It owns the frame and nothing else. Navigation destinations arrive as props,
// every piece of text arrives already translated, and the actions are slots, so
// the shell has no opinion about routing, translation or what a product's
// primary action happens to be.

// The drawer ships only to sessions that open it. Desktop never loads its code,
// or the dialog primitive it pulls in.
const MobileDrawer = defineAsyncComponent(() => import('./MobileDrawer.vue'))

const props = withDefaults(
  defineProps<{
    /** Flat navigation. Ignored when `groups` is supplied. */
    items?: NavItem[]
    /** Grouped navigation, each group under its own eyebrow label. */
    groups?: NavGroup[]
    labels: ShellLabels
    /** Component used to render navigation links. Defaults to a plain anchor. */
    linkComponent?: LinkComponent
    /** Class the link component applies to the active item. */
    activeClass?: string
    /**
     * The key of the destination for the page shown. The shell owns no router;
     * it uses this only to mark the bottom bar's last place as current when
     * that page is one the bar does not hold.
     */
    currentKey?: string
  }>(),
  { items: () => [], linkComponent: 'a', activeClass: 'bg-white/[0.07] !text-white' },
)

const emit = defineEmits<{ navigate: [item: NavItem] }>()

// Unwrapped before it is rendered — see SidebarContent for why.
const link = computed(() => toRaw(props.linkComponent))

// Every destination in the order the menu shows them: the pinned groups stand at its bottom.
const flatItems = computed<NavItem[]>(() => {
  const groups = props.groups
  if (!groups?.length) return props.items

  return [...groups.filter((g) => !g.pinned), ...groups.filter((g) => g.pinned)].flatMap((g) => g.items)
})
// The bottom tab bar has no room for group structure; it gets every destination in order, locked
// ones included — locked is never hidden. A pinned group is a corner of the menu, so its entries
// have no place in the bar unless one is marked for it.
const barCandidates = computed<NavItem[]>(() => {
  const groups = props.groups
  if (!groups?.length) return props.items
  const aside = new Set(groups.filter((g) => g.pinned).flatMap((g) => g.items.filter((item) => !item.bar)))

  return flatItems.value.filter((item) => !aside.has(item))
})

// A phone's bar holds five places. With more destinations, and words for the
// last place, it keeps four (the marked ones, else the first) and the last
// place opens the menu, where every destination is.
const BAR_PLACES = 5
const barItems = computed<NavItem[]>(() => {
  const all = barCandidates.value
  if (!props.labels.more || all.length <= BAR_PLACES) return all
  const marked = all.filter((item) => item.bar)

  return (marked.length > 0 ? marked : all).slice(0, BAR_PLACES - 1)
})
// The last place stands for what the bar could not hold, not for a pinned entry it never takes.
const barHasMore = computed(() => barItems.value.length < barCandidates.value.length)
const moreIsCurrent = computed(
  () =>
    barHasMore.value &&
    !!props.currentKey &&
    flatItems.value.some((item) => item.key === props.currentKey) &&
    !barItems.value.some((item) => item.key === props.currentKey),
)

const drawerOpen = ref(false)
const drawerLoaded = ref(false)

function openDrawer(): void {
  // Mounted on first open so the chunk is fetched on demand, then left mounted.
  drawerLoaded.value = true
  drawerOpen.value = true
}

function onNavigate(item: NavItem): void {
  drawerOpen.value = false
  emit('navigate', item)
}
</script>

<template>
  <div
    class="flex min-h-screen bg-paper [--shell-bottom-bar:calc(60px_+_env(safe-area-inset-bottom,0px))] lg:[--shell-bottom-bar:0px]"
  >
    <!-- `--shell-bottom-bar` is the height of what the shell fixes to the bottom
         of the window: the tab bar (60px) and the safe area under it below `lg`,
         nothing from `lg` up. The tab bar takes its height from this same value,
         so the two cannot drift; pages read it to keep their own bars above the
         tab bar. -->
    <!-- Bypass block: a keyboard or assistive-technology user jumps straight to
         the page content instead of walking the whole navigation. -->
    <a
      href="#main"
      class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-btn focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
    >
      {{ labels.skipToContent }}
    </a>

    <aside
      class="sticky top-0 hidden h-screen w-[250px] shrink-0 bg-console text-console-text lg:flex"
    >
      <SidebarContent
        :items="items"
        :groups="groups"
        :link-component="link"
        :active-class="activeClass"
        :nav-label="labels.primaryNav"
        :section-label="labels.section"
        :locked-label="labels.locked"
        :dot-label="labels.dot"
        @navigate="onNavigate"
      >
        <template #brand><slot name="brand" /></template>
        <template v-if="$slots['sidebar-top']" #top>
          <div class="-mt-1.5 pb-3 empty:hidden"><slot name="sidebar-top" /></div>
        </template>
        <template #extra><slot name="sidebar-extra" /></template>
        <template #footer><slot name="sidebar-footer" /></template>
      </SidebarContent>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <header
        class="sticky top-0 z-10 flex h-[60px] items-center gap-3 border-b border-line bg-paper/[0.86] px-4 backdrop-blur-[10px] sm:px-5 lg:px-[30px]"
      >
        <button
          type="button"
          class="-ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-btn text-ink hover:bg-band focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus lg:hidden"
          :aria-label="labels.openMenu"
          @click="openDrawer"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round" />
          </svg>
        </button>

        <!-- Whatever the product puts at the left of its top bar on desktop. -->
        <div class="hidden lg:flex"><slot name="topbar-start" /></div>

        <!-- Small screens centre the brand; large ones push the actions right. -->
        <div class="flex flex-1 justify-center lg:hidden"><slot name="brand-compact" /></div>
        <div class="hidden flex-1 lg:block"></div>

        <slot name="topbar-actions" />
      </header>

      <main
        id="main"
        tabindex="-1"
        class="flex-1 px-4 pt-6 pb-[calc(var(--shell-bottom-bar)_+_36px)] focus:outline-none sm:px-8 sm:pt-8 sm:pb-[calc(var(--shell-bottom-bar)_+_36px)] lg:px-9 lg:pt-[34px] lg:pb-[60px]"
      >
        <slot />
      </main>
    </div>

    <nav
      data-testid="bottom-nav"
      class="fixed inset-x-0 bottom-0 z-30 flex h-[var(--shell-bottom-bar)] border-t border-console-line bg-console pb-[env(safe-area-inset-bottom)] lg:hidden"
      :aria-label="labels.primaryNav"
    >
      <template v-for="item in barItems" :key="item.key">
        <a
          v-if="item.locked"
          aria-disabled="true"
          class="flex min-w-0 flex-1 cursor-not-allowed flex-col items-center gap-1 py-2.5 text-[10px] leading-[15px] font-medium text-console-muted opacity-55"
        >
          <NavIcon :name="item.icon" :size="20" class="shrink-0" />
          <span class="w-full truncate text-center">{{ item.barLabel ?? item.label }}</span>
          <span v-if="labels.locked" class="sr-only">{{ labels.locked }}</span>
        </a>
        <component
          :is="link"
          v-else
          v-bind="item.linkProps"
          class="relative flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-[10px] leading-[15px] font-medium text-console-muted focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-console-focus"
          active-class="!text-white"
          @click="emit('navigate', item)"
        >
          <NavIcon :name="item.icon" :size="20" class="shrink-0" />
          <span class="w-full truncate text-center">{{ item.barLabel ?? item.label }}</span>
          <!-- At the glyph's upper right, outside the line of the label. -->
          <template v-if="item.dot">
            <span data-nav-dot aria-hidden="true" class="absolute left-1/2 top-2 ml-1.5 h-2 w-2 rounded-full bg-status-late"></span>
            <span v-if="labels.dot" class="sr-only">{{ labels.dot }}</span>
          </template>
        </component>
      </template>
      <button
        v-if="barHasMore"
        type="button"
        data-testid="bottom-more"
        aria-haspopup="dialog"
        :aria-expanded="drawerOpen ? 'true' : 'false'"
        :aria-current="moreIsCurrent ? 'page' : undefined"
        class="flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-[10px] leading-[15px] font-medium text-console-muted focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-console-focus"
        :class="moreIsCurrent ? '!text-white' : ''"
        @click="openDrawer"
      >
        <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round" />
        </svg>
        <span class="w-full truncate text-center">{{ labels.more }}</span>
      </button>
    </nav>

    <MobileDrawer
      v-if="drawerLoaded"
      v-model:open="drawerOpen"
      :title="labels.menu"
      :close-label="labels.close"
    >
      <template #header><slot name="brand-drawer" /></template>
      <SidebarContent
        hide-brand
        :items="items"
        :groups="groups"
        :link-component="link"
        :active-class="activeClass"
        :nav-label="labels.primaryNav"
        :section-label="labels.section"
        :locked-label="labels.locked"
        :dot-label="labels.dot"
        @navigate="onNavigate"
      >
        <template v-if="$slots['sidebar-top']" #top>
          <div class="pb-3 empty:hidden"><slot name="sidebar-top" /></div>
        </template>
        <template #extra><slot name="sidebar-extra" /></template>
        <template #footer><slot name="sidebar-footer" /></template>
      </SidebarContent>
    </MobileDrawer>
  </div>
</template>
