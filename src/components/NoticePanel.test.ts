import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import NoticePanel from './NoticePanel.vue'
import type { NoticeGroup } from './types'

const groups: NoticeGroup[] = [
  {
    key: 'new',
    heading: 'New',
    rows: [
      {
        id: 'a',
        unread: true,
        icon: 'clipboard',
        strong: 'Anna',
        sentence: 'gave you a job',
        mono: '#12',
        main: 'Bolt the trusses',
        muted: 'Roof',
        time: '5 min ago',
      },
      {
        id: 'b',
        icon: 'chat',
        strong: 'Juris',
        sentence: 'wrote',
        mono: '#13',
        main: 'Hidden name',
        gone: 'A thing you can no longer see',
        time: 'yesterday',
      },
    ],
  },
  { key: 'earlier', heading: 'Earlier', rows: [] },
]

const words = {
  title: 'Notices',
  closeLabel: 'Close',
  unreadLabel: 'Unread.',
  markAllLabel: 'Mark all',
  emptyTitle: 'Nothing yet.',
  emptyText: 'It will show here.',
  loadingText: 'Reading…',
  failedText: 'Could not be read.',
  retryLabel: 'Try again',
}

const panel = (props: Record<string, unknown> = {}) =>
  mount(NoticePanel, { props: { ...words, open: true, narrow: false, groups, ...props }, attachTo: document.body })

describe('NoticePanel', () => {
  it('is a dialog named by its title, modal only when it covers the window', async () => {
    const w = panel()
    expect(w.attributes('role')).toBe('dialog')
    expect(document.getElementById(w.attributes('aria-labelledby') ?? '')?.textContent).toBe('Notices')
    expect(w.attributes('aria-modal')).toBeUndefined()
    await w.setProps({ narrow: true })
    expect(w.attributes('aria-modal')).toBe('true')
    w.unmount()
  })

  it('draws nothing inside while closed', () => {
    expect(panel({ open: false }).text()).toBe('')
  })

  it('draws a group with rows under its heading, and not one without', () => {
    expect(panel().findAll('h3').map((h) => h.text())).toEqual(['New'])
  })

  it('draws a row as a sentence, its second line and its time', () => {
    const row = panel().get('[data-notice-row="a"]')
    expect(row.element.tagName).toBe('BUTTON')
    expect(row.get('b').text()).toBe('Anna')
    expect(row.get('[data-notice-what]').text()).toBe('Anna gave you a job')
    expect(row.get('[data-notice-second]').element.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '#12 Bolt the trusses · Roof',
    )
    expect(row.text()).toContain('5 min ago')
    expect(row.get('.sr-only').text()).toBe('Unread.')
  })

  it('reports the row opened', async () => {
    const w = panel()
    await w.get('[data-notice-row="a"]').trigger('click')
    expect(w.emitted('open')).toEqual([['a']])
  })

  it('draws a row whose thing is gone as plain text, without its names', async () => {
    const w = panel()
    const row = w.get('[data-notice-row="b"]')
    expect(row.element.tagName).toBe('DIV')
    expect(row.text()).toContain('A thing you can no longer see')
    expect(row.text()).not.toContain('Hidden name')
    expect(row.text()).not.toContain('#13')
    await row.trigger('click')
    expect(w.emitted('open')).toBeUndefined()
  })

  it('draws a row that cannot be opened as neither a button nor a link', () => {
    const rows = [{ id: 'c', icon: 'chat', strong: 'A', sentence: 'wrote', time: 'now', openable: false }]
    const w = panel({ groups: [{ key: 'g', heading: 'G', rows }] })
    expect(w.get('[data-notice-row="c"]').element.tagName).toBe('DIV')
    expect(w.find('li button, li a').exists()).toBe(false)
  })

  it('offers to mark all only when told so', async () => {
    const w = panel()
    expect(w.find('[data-notice-mark-all]').exists()).toBe(false)
    await w.setProps({ canMarkAll: true })
    await w.get('[data-notice-mark-all]').trigger('click')
    expect(w.emitted('markAll')).toHaveLength(1)
  })

  it('has a close button only when narrow', async () => {
    const w = panel()
    expect(w.find('[data-notice-close]').exists()).toBe(false)
    await w.setProps({ narrow: true })
    await w.get('[data-notice-close]').trigger('click')
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('offers older rows only when there are some, and asks once at a time', async () => {
    const w = panel()
    expect(w.find('[data-notice-older]').exists()).toBe(false)
    await w.setProps({ olderLabel: 'Show older' })
    await w.get('[data-notice-older]').trigger('click')
    expect(w.emitted('older')).toHaveLength(1)
    await w.setProps({ olderBusy: true })
    expect(w.get('[data-notice-older]').attributes('aria-disabled')).toBe('true')
    await w.get('[data-notice-older]').trigger('click')
    expect(w.emitted('older')).toHaveLength(1)
  })

  it('says there is nothing, and draws no rows', () => {
    const w = panel({ state: 'empty' })
    expect(w.get('[role="status"]').text()).toContain('Nothing yet.')
    expect(w.text()).toContain('It will show here.')
    expect(w.find('[data-notice-row]').exists()).toBe(false)
  })

  it('says it failed and offers to try again, never that there is nothing', async () => {
    const w = panel({ state: 'failed', olderLabel: 'Show older' })
    expect(w.get('[role="alert"]').text()).toBe('Could not be read.')
    expect(w.text()).not.toContain('Nothing yet.')
    expect(w.find('[data-notice-row]').exists()).toBe(false)
    expect(w.find('[data-notice-older]').exists()).toBe(false)
    await w.get('[data-notice-retry]').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })

  it('says it is reading', () => {
    expect(panel({ state: 'loading' }).get('[role="status"]').text()).toBe('Reading…')
  })

  it('keeps one scrolling body while rows are added, so its place is kept', async () => {
    const w = panel()
    const body = w.get('[data-notice-body]').element
    await w.setProps({ groups: [...groups, { key: 'old', heading: 'Old', rows: groups[0]?.rows ?? [] }] })
    expect(w.get('[data-notice-body]').element).toBe(body)
  })
})
