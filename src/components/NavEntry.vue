<script setup lang="ts">
import NavIcon from './NavIcon.vue'
import type { LinkComponent, NavItem } from './types'

// One entry of the side menu, drawn the same wherever in the menu its group stands: a link, or,
// when locked, a placeholder that is shown and goes nowhere.
// A dot is a mark that is there or not, whatever its colour; its words say it to a reader.
defineProps<{
  item: NavItem
  /** Already unwrapped by the menu that draws the entry. */
  linkComponent: LinkComponent
  activeClass: string
  lockedLabel?: string
  dotLabel?: string
  /** Drawn by name only, without its glyph: the entries of a pinned group. */
  plain?: boolean
}>()

const emit = defineEmits<{ navigate: [item: NavItem] }>()
</script>

<template>
  <!-- A placeholder link: no href, so it navigates nowhere and stays out of the tab order, while
       assistive technology still reads it and hears it is unavailable. -->
  <a
    v-if="item.locked"
    aria-disabled="true"
    class="flex cursor-not-allowed items-center gap-[11px] rounded-[9px] px-3 py-2.5 text-sm font-medium text-console-muted opacity-55"
  >
    <NavIcon v-if="!plain" :name="item.icon" />
    <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
    <span
      v-if="item.tag"
      class="rounded-[5px] bg-white/[0.08] px-1.5 py-0.5 font-mono text-[9.5px] font-medium uppercase leading-none tracking-[0.08em]"
    >
      {{ item.tag }}
    </span>
    <NavIcon name="lock" :size="13" class="shrink-0" />
    <span v-if="lockedLabel" class="sr-only">{{ lockedLabel }}</span>
  </a>

  <component
    :is="linkComponent"
    v-else
    v-bind="item.linkProps"
    class="flex items-center gap-[11px] rounded-[9px] px-3 py-2.5 text-sm font-medium text-console-muted hover:bg-white/[0.07] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-console-focus"
    :active-class="activeClass"
    @click="emit('navigate', item)"
  >
    <NavIcon v-if="!plain" :name="item.icon" />
    <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
    <span
      v-if="item.tag"
      class="rounded-[5px] bg-white/[0.08] px-1.5 py-0.5 font-mono text-[9.5px] font-medium uppercase leading-none tracking-[0.08em]"
    >
      {{ item.tag }}
    </span>
    <template v-if="item.dot">
      <span data-nav-dot aria-hidden="true" class="h-2 w-2 shrink-0 rounded-full bg-status-late"></span>
      <span v-if="dotLabel" class="sr-only">{{ dotLabel }}</span>
    </template>
  </component>
</template>
