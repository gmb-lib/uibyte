import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import NoticeBell from './NoticeBell.vue'
import type { NoticeGroup } from './types'

const groups: NoticeGroup[] = [
  {
    key: 'new',
    heading: 'New',
    rows: [{ id: 'a', unread: true, icon: 'chat', strong: 'Anna', sentence: 'wrote', time: 'now' }],
  },
]

// After-hooks run last-registered first: unmount, then clear the body.
afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})
enableAutoUnmount(afterEach)

// jsdom lays nothing out, so the window's width is stood in for.
let width = 1280
beforeEach(() => {
  width = 1280
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockImplementation(() => width)
  document.body.innerHTML = '<main id="page"><button id="elsewhere">Elsewhere</button></main>'
  // jsdom hides every popover by its own style sheet and has no `showPopover` to show
  // one, and nothing hidden takes focus. The component's own hiding is an inline style,
  // which still wins over this rule.
  document.head.innerHTML = '<style>[popover] { display: block }</style>'
})

function mounted(props: Record<string, unknown> = {}) {
  const host = document.body.appendChild(document.createElement('div'))
  return mount(NoticeBell, {
    props: {
      count: 1,
      label: 'Notices, 1 new',
      title: 'Notices',
      closeLabel: 'Close',
      unreadLabel: 'Unread.',
      olderLabel: 'Show older',
      groups,
      ...props,
    },
    attachTo: host,
  })
}

const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector) as T
const bell = () => find<HTMLButtonElement>('[aria-haspopup="dialog"]')
const dialog = () => find('[role="dialog"]')
const page = () => find('#page')
const isOpen = () => bell().getAttribute('aria-expanded') === 'true'
const key = (k: string) =>
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
  )
const press = (el: Element) => el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }))

async function open(props: Record<string, unknown> = {}) {
  const w = mounted(props)
  bell().focus()
  bell().click()
  await flushPromises()
  return w
}

describe('NoticeBell', () => {
  it('starts closed, with the button pointing at a panel that is there', () => {
    mounted()
    expect(isOpen()).toBe(false)
    expect(dialog().id).toBe(bell().getAttribute('aria-controls'))
    expect(dialog().style.display).toBe('none')
  })

  it('opens on a press, tells the host and moves focus into the panel', async () => {
    const w = await open()
    expect(isOpen()).toBe(true)
    expect(w.emitted('update:open')).toEqual([[true]])
    expect(dialog().style.display).not.toBe('none')
    expect(document.activeElement).toBe(dialog())
  })

  it('closes on Escape and gives focus back to the bell', async () => {
    await open()
    key('Escape')
    await flushPromises()
    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(bell())
  })

  it('closes on the bell pressed again and keeps focus on it', async () => {
    await open()
    press(bell())
    bell().click()
    await flushPromises()
    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(bell())
  })

  it('closes on a press outside without moving focus', async () => {
    await open()
    const focus = vi.spyOn(bell(), 'focus')
    press(find('#elsewhere'))
    await flushPromises()
    expect(isOpen()).toBe(false)
    expect(focus).not.toHaveBeenCalled()
  })

  it('stays open on a press inside', async () => {
    await open()
    press(dialog())
    await flushPromises()
    expect(isOpen()).toBe(true)
  })

  it('closes on an opened row, with focus on the bell before the host is told', async () => {
    let focused: Element | null = null
    const w = await open({ onOpen: () => (focused = document.activeElement) })
    find('[data-notice-row="a"]').click()
    await flushPromises()
    expect(w.emitted('open')).toEqual([['a']])
    expect(focused).toBe(bell())
    expect(isOpen()).toBe(false)
  })

  it('gives focus back when the host closes it', async () => {
    const w = mounted({ open: true })
    await flushPromises()
    expect(document.activeElement).toBe(dialog())
    await w.setProps({ open: false })
    await flushPromises()
    expect(document.activeElement).toBe(bell())
  })

  it('keeps focus in the panel when older rows are asked for', async () => {
    const w = await open()
    find('[data-notice-older]').focus()
    find('[data-notice-older]').click()
    await flushPromises()
    expect(w.emitted('older')).toHaveLength(1)
    expect(document.activeElement).toBe(dialog())
  })

  it('leaves the page usable when there is room', async () => {
    await open()
    expect(dialog().getAttribute('aria-modal')).toBeNull()
    expect(page().hasAttribute('inert')).toBe(false)
    expect(bell().hasAttribute('inert')).toBe(false)
  })

  it('covers a narrow window: modal, everything else inert, with a close button', async () => {
    width = 390
    await open()
    expect(dialog().getAttribute('aria-modal')).toBe('true')
    expect(page().hasAttribute('inert')).toBe(true)
    expect(bell().hasAttribute('inert')).toBe(true)
    expect(dialog().closest('[inert]')).toBeNull()

    find('[data-notice-close]').click()
    await flushPromises()
    expect(isOpen()).toBe(false)
    expect(document.querySelector('[inert]')).toBeNull()
    expect(document.activeElement).toBe(bell())
  })

  it('follows the window between narrow and wide while open', async () => {
    await open()
    width = 390
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(page().hasAttribute('inert')).toBe(true)
    width = 1280
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(document.querySelector('[inert]')).toBeNull()
  })

  it('leaves alone what was inert already', async () => {
    width = 390
    page().setAttribute('inert', '')
    await open()
    key('Escape')
    await flushPromises()
    expect(page().hasAttribute('inert')).toBe(true)
  })

  it('gives the page back when it is taken away while open', async () => {
    width = 390
    const w = await open()
    w.unmount()
    expect(document.querySelector('[inert]')).toBeNull()
  })

  it('uses the top layer where the browser has one', async () => {
    const show = vi.fn()
    const hide = vi.fn()
    Object.assign(HTMLElement.prototype, { showPopover: show, hidePopover: hide })
    try {
      await open()
      expect(dialog().getAttribute('popover')).toBe('manual')
      expect(show).toHaveBeenCalledTimes(1)
      key('Escape')
      await flushPromises()
      expect(hide).toHaveBeenCalledTimes(1)
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'showPopover')
      Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover')
    }
  })
})
