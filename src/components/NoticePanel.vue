<script setup lang="ts">
import { computed, ref, useId } from 'vue'

import Icon from './Icon.vue'
import StateBlock from './StateBlock.vue'
import type { NoticeGroup, NoticeRow, ReadState } from './types'

// What the bell opens: a titled dialog with its rows, or the one thing there is
// to say instead. Where it stands, when it opens and closes, and what happens to
// focus on the way in and out belong to the component that holds it.
//
// The element stays in the page while closed, so the button's reference to it
// always points at something; what is inside is drawn only while open, so each
// opening starts at the top. While open, the scrolling body is one element
// whatever it holds, so rows that change or are added leave it where it was.
const props = defineProps<{
  open: boolean
  /** The window is too narrow for a panel under the button: cover all of it. */
  narrow: boolean
  title: string
  closeLabel: string
  unreadLabel: string
  groups: NoticeGroup[]
  state?: ReadState
  canMarkAll?: boolean
  markAllLabel?: string
  olderLabel?: string
  olderBusy?: boolean
  emptyTitle?: string
  emptyText?: string
  loadingText?: string
  failedText?: string
  retryLabel?: string
}>()

const emit = defineEmits<{ open: [id: string]; markAll: []; older: []; retry: []; close: [] }>()

const uid = useId()
const titleId = `${uid}-title`
const root = ref<HTMLElement | null>(null)

const shown = computed(() => props.groups.filter((group) => group.rows.length > 0))

// A row whose thing is gone is never a button, whatever else it says.
const canOpen = (row: NoticeRow): boolean => row.openable !== false && !row.gone

// The button pressed may be gone with the answer to its own press, so focus is
// put on the panel first and is never left on the page behind.
function act(what: 'markAll' | 'older' | 'retry'): void {
  if (what === 'older' && props.olderBusy) return
  root.value?.focus({ preventScroll: true })
  if (what === 'markAll') emit('markAll')
  else if (what === 'older') emit('older')
  else emit('retry')
}

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus'
</script>

<template>
  <div
    ref="root"
    role="dialog"
    tabindex="-1"
    popover="manual"
    :aria-labelledby="titleId"
    :aria-modal="narrow ? 'true' : undefined"
    class="fixed inset-auto z-50 m-0 flex flex-col overflow-hidden bg-surface p-0 text-left text-[14.5px] font-normal leading-[1.45] text-ink outline-none"
    :class="
      narrow
        ? 'h-[100dvh] max-h-none w-full max-w-none rounded-none border-0 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]'
        : 'h-auto rounded-card border border-line shadow-[0_14px_38px_rgba(22,24,27,0.16)]'
    "
  >
    <template v-if="open">
      <div class="flex flex-none flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b border-line/60 px-4 py-3">
        <h2 :id="titleId" class="m-0 flex-1 font-bold" :class="narrow ? 'text-[18px]' : 'text-[16px]'">{{ title }}</h2>
        <button
          v-if="canMarkAll && markAllLabel"
          type="button"
          data-notice-mark-all
          class="rounded-chip px-1.5 py-1 text-[12.5px] font-semibold text-status-ontrack-fg focus-visible:outline-offset-2"
          :class="focusRing"
          @click="act('markAll')"
        >{{ markAllLabel }}</button>
        <button
          v-if="narrow"
          type="button"
          data-notice-close
          class="grid h-9 w-9 place-items-center rounded-[9px] border border-line bg-surface p-0 focus-visible:outline-offset-2"
          :class="focusRing"
          :aria-label="closeLabel"
          @click="emit('close')"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <div data-notice-body class="min-h-0 overflow-auto overscroll-contain">
        <StateBlock v-if="state === 'loading'" state="loading" :text="loadingText" />
        <div
          v-else-if="state === 'failed'"
          data-state="failed"
          class="m-3 rounded-card border border-line border-l-[3px] border-l-status-blocked bg-status-blocked-bg px-4 py-3.5"
        >
          <p role="alert" class="m-0 font-semibold">{{ failedText }}</p>
          <button
            v-if="retryLabel"
            type="button"
            data-notice-retry
            class="mt-3 rounded-[9px] border border-line bg-surface px-3 py-1.5 text-[13px] font-medium focus-visible:outline-offset-2"
            :class="focusRing"
            @click="act('retry')"
          >{{ retryLabel }}</button>
        </div>
        <div v-else-if="state === 'empty'" data-state="empty" role="status" class="px-5 pb-[34px] pt-7 text-center">
          <h3 v-if="emptyTitle" class="m-0 mb-1.5 text-[15px] font-bold">{{ emptyTitle }}</h3>
          <p v-if="emptyText" class="m-0 text-[13.5px] text-muted-strong">{{ emptyText }}</p>
        </div>
        <template v-else>
          <template v-for="group in shown" :key="group.key">
            <h3
              :id="`${uid}-group-${group.key}`"
              class="m-0 px-4 pb-[5px] pt-3 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-muted"
            >{{ group.heading }}</h3>
            <ul class="m-0 list-none p-0" :aria-labelledby="`${uid}-group-${group.key}`">
              <li v-for="row in group.rows" :key="row.id">
                <component
                  :is="canOpen(row) ? 'button' : 'div'"
                  :type="canOpen(row) ? 'button' : undefined"
                  :data-notice-row="row.id"
                  :data-unread="row.unread ? '' : undefined"
                  class="grid w-full grid-cols-[8px_30px_minmax(0,1fr)] items-start gap-x-[9px] border-t border-line/60 py-[11px] pl-2.5 pr-4 text-left text-[13.5px]"
                  :class="[
                    row.unread ? 'bg-status-ontrack-bg/35 text-ink' : 'text-muted-strong',
                    canOpen(row) && [
                      focusRing,
                      'focus-visible:-outline-offset-2',
                      row.unread ? 'hover:bg-status-ontrack-bg/60' : 'hover:bg-band',
                    ],
                  ]"
                  @click="canOpen(row) && emit('open', row.id)"
                >
                  <span aria-hidden="true" class="mt-[11px] h-2 w-2 rounded-full" :class="row.unread ? 'bg-status-ontrack' : ''"></span>
                  <span class="grid h-[30px] w-[30px] place-items-center rounded-lg border border-line bg-surface text-muted-strong">
                    <Icon :name="row.icon" :size="16" />
                  </span>
                  <span class="block min-w-0 break-words">
                    <span v-if="row.unread" class="sr-only">{{ unreadLabel }}</span>
                    <span data-notice-what class="block" :class="row.unread ? 'font-semibold text-ink' : 'font-normal'">
                      <b :class="row.unread ? 'font-bold' : 'font-semibold'">{{ row.strong }}</b> {{ row.sentence }}
                    </span>
                    <span
                      v-if="row.gone || row.mono || row.main || row.muted"
                      data-notice-second
                      class="mt-0.5 block text-[12.5px]"
                      :class="[row.unread ? 'font-semibold' : '', row.gone ? 'italic' : '']"
                    >
                      <template v-if="row.gone">{{ row.gone }}</template>
                      <template v-else>
                        <span v-if="row.mono" class="font-mono text-[12px]">{{ row.mono }}</span>
                        <template v-if="row.main">{{ row.mono ? ` ${row.main}` : row.main }}</template>
                        <span v-if="row.muted">{{ row.mono || row.main ? '\u00a0· ' : '' }}{{ row.muted }}</span>
                      </template>
                    </span>
                    <span class="mt-0.5 block text-[12px] font-normal text-muted-strong">{{ row.time }}</span>
                  </span>
                </component>
              </li>
            </ul>
          </template>
          <button
            v-if="olderLabel"
            type="button"
            data-notice-older
            class="mx-4 mb-3.5 mt-2.5 block w-[calc(100%-32px)] rounded-[9px] border border-line bg-surface p-2 text-[13.5px] font-medium focus-visible:outline-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            :class="focusRing"
            :aria-disabled="olderBusy || undefined"
            @click="act('older')"
          >{{ olderLabel }}</button>
        </template>
      </div>
    </template>
  </div>
</template>
