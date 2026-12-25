import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BellButton from './BellButton.vue'

const bell = (props: Record<string, unknown> = {}) =>
  mount(BellButton, { props: { count: 3, label: 'Notices, 3 new', open: false, controls: 'list', ...props } })

const badge = (props: Record<string, unknown>) => {
  const found = bell(props).find('[data-bell-count]')
  return found.exists() ? found.text() : null
}

describe('BellButton', () => {
  it.each([
    [null, null],
    [0, null],
    [1, '1'],
    [99, '99'],
    [100, '99+'],
  ])('draws %s as %s', (count, drawn) => {
    expect(badge({ count })).toBe(drawn)
  })

  it('takes another largest number', () => {
    expect(badge({ count: 9, max: 9 })).toBe('9')
    expect(badge({ count: 10, max: 9 })).toBe('9+')
  })

  it('moves a long number left, so it stays by the button', () => {
    expect(bell({ count: 100 }).get('[data-bell-count]').classes()).toContain('left-[14px]')
    expect(bell({ count: 99 }).get('[data-bell-count]').classes()).toContain('left-[22px]')
  })

  it('is named by the host’s words, and the drawn number is not heard again', () => {
    const w = bell()
    expect(w.get('button').attributes('aria-label')).toBe('Notices, 3 new')
    expect(w.get('[data-bell-count]').attributes('aria-hidden')).toBe('true')
    expect(w.get('svg').attributes('aria-hidden')).toBe('true')
  })

  it('says it opens a dialog, which one, and whether it is open', async () => {
    const w = bell()
    const button = w.get('button')
    expect(button.attributes('aria-haspopup')).toBe('dialog')
    expect(button.attributes('aria-controls')).toBe('list')
    expect(button.attributes('aria-expanded')).toBe('false')
    await w.setProps({ open: true })
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(button.classes()).toContain('bg-ink')
  })

  it('reports a press', async () => {
    const w = bell()
    await w.get('button').trigger('click')
    expect(w.emitted('press')).toHaveLength(1)
  })
})
