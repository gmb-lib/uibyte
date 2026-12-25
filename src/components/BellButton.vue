<script setup lang="ts">
import { computed } from 'vue'

import Icon from './Icon.vue'

// The bell and its number. It counts nothing and words nothing: the host gives
// the number and the whole accessible name, which should say the number in words.
// The drawn number is for the eye only, so it is not heard twice.
const props = withDefaults(
  defineProps<{
    /** How many are new. No number is drawn at 0 or `null` (not known). */
    count: number | null
    /** The largest number drawn as it is; above it the badge reads "99+". */
    max?: number
    /** The button's whole accessible name. Already translated. */
    label: string
    open: boolean
    /** The id of the panel the button opens. */
    controls: string
  }>(),
  { max: 99 },
)

const emit = defineEmits<{ press: [] }>()

const badge = computed(() => {
  if (props.count === null || !(props.count > 0)) return ''
  return props.count > props.max ? `${props.max}+` : String(props.count)
})
</script>

<template>
  <button
    type="button"
    class="relative grid h-[38px] w-[38px] shrink-0 place-items-center rounded-btn border p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    :class="open ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'"
    :aria-label="label"
    aria-haspopup="dialog"
    :aria-expanded="open ? 'true' : 'false'"
    :aria-controls="controls"
    @click="emit('press')"
  >
    <Icon name="bell" :size="19" stroke-width="1.8" />
    <span
      v-if="badge"
      data-bell-count
      aria-hidden="true"
      class="absolute -top-[7px] h-[18px] min-w-[18px] whitespace-nowrap rounded-full border-2 border-paper bg-status-late-fg px-[5px] text-center font-mono text-[10px] font-medium leading-[14px] text-white"
      :class="badge.length > 2 ? 'left-[14px]' : 'left-[22px]'"
    >{{ badge }}</span>
  </button>
</template>
