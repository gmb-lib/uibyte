import { afterEach, describe, it, expect, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub, type VueWrapper } from '@vue/test-utils'
import AppShell from './AppShell.vue'
import type { NavGroup, NavItem, ShellLabels } from './types'

const items: NavItem[] = [
  { key: 'home', label: 'Home', icon: 'grid', linkProps: { to: { name: 'home' } } },
  { key: 'files', label: 'Files', icon: 'doc', linkProps: { to: { name: 'files' } } },
  { key: 'people', label: 'People', icon: 'people', linkProps: { to: { name: 'people' } } },
]

const labels: ShellLabels = {
  skipToContent: 'Skip to main content',
  openMenu: 'Open menu',
  menu: 'Menu',
  close: 'Close',
  primaryNav: 'Primary',
  section: 'Workspace',
}

const mountShell = () =>
  mount(AppShell, {
    props: { items, labels, linkComponent: RouterLinkStub },
    slots: { default: '<p>page</p>' },
  })

describe('AppShell', () => {
  it('exposes a skip-to-content link targeting the main landmark', () => {
    const w = mountShell()
    expect(w.get('a[href="#main"]').text()).toBe('Skip to main content')

    const main = w.get('main')
    expect(main.attributes('id')).toBe('main')
    expect(main.attributes('tabindex')).toBe('-1')
  })

  it('renders a mobile bottom tab bar with every navigation item', () => {
    const w = mountShell()
    const bottom = w.get('[data-testid="bottom-nav"]')
    expect(bottom.findAllComponents(RouterLinkStub)).toHaveLength(items.length)
  })

  it('provides a labelled drawer trigger but does not mount the drawer until opened', () => {
    const w = mountShell()
    expect(w.find('button[aria-label="Open menu"]').exists()).toBe(true)
    // The drawer is lazy — absent, along with its close control, before first open.
    expect(w.find('[aria-label="Close"]').exists()).toBe(false)
  })

  it('renders the page content it is given', () => {
    expect(mountShell().get('main').text()).toBe('page')
  })

  // The whole point of the extraction: the frame takes its destinations and its
  // words from the host, and reaches for no router, store or translator itself.
  it('takes every destination and every word from its props', () => {
    const w = mountShell()
    const text = w.text()
    for (const item of items) expect(text).toContain(item.label)
    expect(text).toContain('Workspace')
    expect(w.get('nav[aria-label="Primary"]')).toBeTruthy()
  })

  it('hands link props straight to the link component', () => {
    const w = mountShell()
    const first = w.findAllComponents(RouterLinkStub)[0]
    expect(first.props('to')).toEqual({ name: 'home' })
  })

  it('reports a navigation to the host', async () => {
    const w = mountShell()
    await w.findAllComponents(RouterLinkStub)[0].trigger('click')
    expect(w.emitted('navigate')?.[0]).toEqual([items[0]])
  })

  it('renders the brand and action slots the host supplies', () => {
    const w = mount(AppShell, {
      props: { items, labels, linkComponent: RouterLinkStub },
      slots: {
        brand: '<span>BRAND</span>',
        'topbar-actions': '<button>New</button>',
        'sidebar-footer': '<span>FOOTER</span>',
      },
    })
    expect(w.text()).toContain('BRAND')
    expect(w.text()).toContain('FOOTER')
    expect(w.get('header button:last-of-type').text()).toBe('New')
  })

  it('renders sidebar-extra content between the navigation and the footer', () => {
    const w = mount(AppShell, {
      props: { items, labels, linkComponent: RouterLinkStub },
      slots: { 'sidebar-extra': '<span>EXTRA</span>', 'sidebar-footer': '<span>FOOTER</span>' },
    })
    const aside = w.get('aside').text()
    expect(aside.indexOf('EXTRA')).toBeGreaterThan(-1)
    expect(aside.indexOf('EXTRA')).toBeLessThan(aside.indexOf('FOOTER'))
  })
})

// The room a page keeps clear of the fixed tab bar. jsdom does not lay out and
// loads no stylesheet, so these tests pin the rules the layout depends on (the
// class lists and the property's definition), not the pixels they produce; the
// pixels are read in a browser.
describe('AppShell bottom room', () => {
  const root = () => mountShell().element as HTMLElement
  const rootClasses = () => Array.from(root().classList)
  const mainClasses = () => mountShell().get('main').classes()
  const barClasses = () => mountShell().get('[data-testid="bottom-nav"]').classes()

  it('keeps the page clear of the tab bar from sm up to lg, not only on a phone', () => {
    const main = mainClasses()
    // The bottom value is its own rule at each width, so no shorthand for both
    // sides (`py-*`) can replace it between sm and lg. It follows the bar's real
    // height: 96px where there is no safe area, more where there is one.
    expect(main).toContain('pb-[calc(var(--shell-bottom-bar)_+_36px)]')
    expect(main).toContain('sm:pb-[calc(var(--shell-bottom-bar)_+_36px)]')
    expect(main).not.toContain('pb-24')
    expect(main).not.toContain('sm:pb-24')
    expect(main).not.toContain('sm:py-8')
    expect(main.filter((c) => /^(sm:)?py-/.test(c))).toEqual([])
  })

  it('leaves the top and the lg values as they were', () => {
    const main = mainClasses()
    for (const c of ['pt-6', 'sm:pt-8', 'lg:pt-[34px]', 'lg:pb-[60px]', 'px-4', 'sm:px-8', 'lg:px-9']) {
      expect(main, c).toContain(c)
    }
  })

  it('sets --shell-bottom-bar on its root: the bar and the safe area below lg, 0px from lg', () => {
    const classes = rootClasses()
    expect(classes).toContain('[--shell-bottom-bar:calc(60px_+_env(safe-area-inset-bottom,0px))]')
    expect(classes).toContain('lg:[--shell-bottom-bar:0px]')
  })

  it('draws the tab bar at the height it publishes, and only below lg', () => {
    const bar = barClasses()
    expect(bar).toContain('h-[var(--shell-bottom-bar)]')
    expect(bar).toContain('pb-[env(safe-area-inset-bottom)]')
    expect(bar).toContain('lg:hidden')
  })

  // The bar has one fixed height: a label on two lines would take the icon's room and squeeze it to a dot.
  it('keeps every label on one line and no icon able to shrink', () => {
    const places = mountShell().get('[data-testid="bottom-nav"]').findAll('a')
    expect(places).toHaveLength(items.length)
    for (const [index, place] of places.entries()) {
      expect(place.get('svg').classes()).toContain('shrink-0')
      expect(place.classes()).toContain('min-w-0')
      const label = place.get('span.truncate')
      expect(label.text()).toBe(items[index]!.label)
    }
  })

  it('shows an item’s short name in the bar and its full name in the menu', () => {
    const w = mount(AppShell, {
      props: { items: [{ ...items[0]!, label: 'Home and everything in it', barLabel: 'Home' }], labels, linkComponent: RouterLinkStub },
    })
    expect(w.get('[data-testid="bottom-nav"] span.truncate').text()).toBe('Home')
    expect(w.text()).toContain('Home and everything in it')
  })
})

describe('AppShell grouped navigation', () => {
  const groups: NavGroup[] = [
    { key: 'work', label: 'Work', items: [items[0], items[1]] },
    { key: 'registers', label: 'Registers', items: [items[2]] },
  ]

  const mountGrouped = () =>
    mount(AppShell, {
      props: { groups, labels, linkComponent: RouterLinkStub },
    })

  it('renders every group label and every item', () => {
    const w = mountGrouped()
    const text = w.text()
    expect(text).toContain('Work')
    expect(text).toContain('Registers')
    for (const item of items) expect(text).toContain(item.label)
  })

  it('keeps one navigation landmark and flattens groups into the bottom bar', () => {
    const w = mountGrouped()
    expect(w.get('aside nav').attributes('aria-label')).toBe('Primary')
    const bottom = w.get('[data-testid="bottom-nav"]')
    expect(bottom.findAllComponents(RouterLinkStub)).toHaveLength(3)
  })
})

describe('AppShell locked items', () => {
  const withLocked: NavItem[] = [
    items[0],
    { key: 'admin', label: 'Catalogue', icon: 'shield', locked: true, tag: 'ADMIN' },
  ]
  const lockedLabels: ShellLabels = { ...labels, locked: 'not available' }

  const mountLocked = () =>
    mount(AppShell, {
      props: { items: withLocked, labels: lockedLabels, linkComponent: RouterLinkStub },
    })

  it('shows a locked item, dimmed and marked, instead of hiding it', () => {
    const w = mountLocked()
    const locked = w.get('aside a[aria-disabled="true"]')
    expect(locked.text()).toContain('Catalogue')
    expect(locked.text()).toContain('ADMIN')
    expect(locked.text()).toContain('not available')
  })

  it('gives a locked item no navigation anywhere it is drawn', async () => {
    const w = mountLocked()
    // Sidebar and bottom bar each render one real link and one placeholder.
    expect(w.findAllComponents(RouterLinkStub)).toHaveLength(2)
    for (const el of w.findAll('a[aria-disabled="true"]')) {
      expect(el.attributes('href')).toBeUndefined()
      await el.trigger('click')
    }
    expect(w.emitted('navigate')).toBeUndefined()
  })
})

// More entries than the phone bar can hold: the bar keeps four and a fifth place
// that opens the menu. The host opts in by giving the place its words.
describe('AppShell phone bar with more destinations than it holds', () => {
  const nine: NavItem[] = Array.from({ length: 9 }, (_, i) => ({
    key: `k${i + 1}`,
    label: `Place ${i + 1}`,
    icon: 'doc' as const,
    linkProps: { to: { name: `k${i + 1}` } },
  }))
  const inTwoGroups = (list: NavItem[]): NavGroup[] => [
    { key: 'a', label: 'First', items: list.slice(0, 5) },
    { key: 'b', label: 'Second', items: list.slice(5) },
  ]
  const moreLabels: ShellLabels = { ...labels, more: 'More', locked: 'not available' }
  const marked = (list: NavItem[], keys: string[]) => list.map((i) => (keys.includes(i.key) ? { ...i, bar: true } : i))

  const mountBar = (props: Record<string, unknown>) =>
    mount(AppShell, {
      props: { labels: moreLabels, linkComponent: RouterLinkStub, ...props },
      attachTo: document.body,
    })
  const bar = (w: VueWrapper) => w.get('[data-testid="bottom-nav"]')
  const places = (w: VueWrapper) => bar(w).findAll(':scope > *').map((e) => e.text())
  const more = (w: VueWrapper) => bar(w).find('[data-testid="bottom-more"]')

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('keeps the four marked destinations, in menu order, and a fifth place for the rest', () => {
    const w = mountBar({ groups: inTwoGroups(marked(nine, ['k9', 'k2', 'k7', 'k4'])) })
    expect(places(w)).toEqual(['Place 2', 'Place 4', 'Place 7', 'Place 9', 'More'])
  })

  it('keeps the first four when none is marked', () => {
    const w = mountBar({ groups: inTwoGroups(nine) })
    expect(places(w)).toEqual(['Place 1', 'Place 2', 'Place 3', 'Place 4', 'More'])
  })

  it('holds five destinations as they are, with no fifth place', () => {
    const w = mountBar({ items: nine.slice(0, 5) })
    expect(places(w)).toEqual(['Place 1', 'Place 2', 'Place 3', 'Place 4', 'Place 5'])
    expect(more(w).exists()).toBe(false)
  })

  it('takes the fifth place from six destinations on', () => {
    const w = mountBar({ items: nine.slice(0, 6) })
    expect(places(w)).toEqual(['Place 1', 'Place 2', 'Place 3', 'Place 4', 'More'])
  })

  it('draws every destination, as before, when the host gives the place no words', () => {
    const w = mountBar({ groups: inTwoGroups(nine), labels })
    expect(places(w)).toEqual(nine.map((i) => i.label))
    expect(more(w).exists()).toBe(false)
  })

  it('keeps only the first four of more than four marked', () => {
    const w = mountBar({ items: marked(nine, ['k1', 'k3', 'k5', 'k6', 'k8', 'k9']) })
    expect(places(w)).toEqual(['Place 1', 'Place 3', 'Place 5', 'Place 6', 'More'])
  })

  it('opens the menu with every destination from the fifth place, a keyboard button that says so', async () => {
    const w = mountBar({ groups: inTwoGroups(nine) })
    const button = more(w)
    expect(button.element.tagName).toBe('BUTTON')
    expect(button.attributes('type')).toBe('button')
    expect(button.attributes('aria-haspopup')).toBe('dialog')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.classes()).toContain('focus-visible:outline')

    await button.trigger('click')
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull(), { timeout: 5000 })
    await flushPromises()
    const menu = document.querySelector('[role="dialog"]') as HTMLElement
    for (const item of nine) expect(menu.textContent).toContain(item.label)
    expect(more(w).attributes('aria-expanded')).toBe('true')
  })

  it('stands for the page shown when that page is one the bar does not hold', () => {
    const w = mountBar({ groups: inTwoGroups(nine), currentKey: 'k6' })
    expect(more(w).attributes('aria-current')).toBe('page')
    expect(more(w).classes()).toContain('!text-white')
  })

  it('does not stand for a page the bar holds, nor for none', () => {
    for (const currentKey of ['k2', undefined, 'not-a-key']) {
      const w = mountBar({ groups: inTwoGroups(nine), currentKey })
      expect(more(w).attributes('aria-current'), String(currentKey)).toBeUndefined()
      expect(more(w).classes(), String(currentKey)).not.toContain('!text-white')
      w.unmount()
    }
  })

  it('shows a locked destination locked wherever it lands, never hidden', async () => {
    const withLocked = nine.map((i) => (i.key === 'k2' || i.key === 'k8' ? { ...i, locked: true } : i))
    const w = mountBar({ items: marked(withLocked, ['k1', 'k2', 'k3', 'k4']) })
    const lockedInBar = bar(w).findAll('a[aria-disabled="true"]')
    expect(lockedInBar).toHaveLength(1)
    expect(lockedInBar[0].text()).toContain('Place 2')
    expect(lockedInBar[0].text()).toContain('not available')

    await more(w).trigger('click')
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull(), { timeout: 5000 })
    await flushPromises()
    const lockedInMenu = [...document.querySelectorAll('[role="dialog"] a[aria-disabled="true"]')].map((e) => e.textContent ?? '')
    expect(lockedInMenu.some((t) => t.includes('Place 8'))).toBe(true)
  })
})

// A group pinned to the bottom of the menu, above the footer, and the dot on an entry.
describe('AppShell pinned group', () => {
  const main: NavItem[] = Array.from({ length: 6 }, (_, i) => ({
    key: `k${i + 1}`,
    label: `Place ${i + 1}`,
    icon: 'doc' as const,
    linkProps: { to: { name: `k${i + 1}` } },
  }))
  const help: NavItem[] = [
    { key: 'guide', label: 'Guide', icon: 'doc', linkProps: { to: { name: 'guide' }, 'data-guide': '' } },
    { key: 'news', label: 'News', icon: 'clock', linkProps: { to: { name: 'news' } }, dot: true },
  ]
  const groupsOf = (items: NavItem[], pinned: NavItem[] = help): NavGroup[] => [
    { key: 'help', label: 'Help', pinned: true, items: pinned },
    { key: 'work', label: 'Work', items },
  ]
  const words: ShellLabels = { ...labels, more: 'More', dot: 'unread', locked: 'not available' }

  const mountPinned = (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) =>
    mount(AppShell, {
      props: { groups: groupsOf(main.slice(0, 3)), labels: words, linkComponent: RouterLinkStub, ...props },
      slots: { 'sidebar-footer': '<span>FOOTER</span>', ...slots },
      attachTo: document.body,
    })
  const bar = (w: VueWrapper) => w.get('[data-testid="bottom-nav"]')
  const places = (w: VueWrapper) => bar(w).findAll(':scope > *').map((e) => e.text())
  const drawer = () => document.querySelector('[role="dialog"]') as HTMLElement | null
  const openDrawer = async (w: VueWrapper) => {
    await w.get('button[aria-label="Open menu"]').trigger('click')
    await vi.waitFor(() => expect(drawer()).not.toBeNull(), { timeout: 5000 })
    await flushPromises()
    return drawer() as HTMLElement
  }

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('stands below the rest of the menu and what follows it, above the footer, as a landmark of its own', () => {
    const w = mountPinned({}, { 'sidebar-extra': '<span>EXTRA</span>' })
    const aside = w.get('aside')
    const group = aside.get('[data-nav-group="help"]')
    expect(group.element.tagName).toBe('NAV')
    expect(group.attributes('aria-label')).toBe('Help')
    expect(group.findAll('a')).toHaveLength(2)
    expect(aside.get('nav[aria-label="Primary"]').text()).not.toContain('Guide')

    // The pinned group was given first and is still drawn last.
    const text = aside.text()
    expect(text.indexOf('Place 3')).toBeLessThan(text.indexOf('EXTRA'))
    expect(text.indexOf('EXTRA')).toBeLessThan(text.indexOf('Help'))
    expect(text.indexOf('News')).toBeLessThan(text.indexOf('FOOTER'))
    expect(group.element.nextElementSibling?.textContent).toBe('FOOTER')
  })

  it('draws its entries by name only, the rest of the menu keeping its glyphs', () => {
    const aside = mountPinned().get('aside')
    expect(aside.get('[data-nav-group="help"]').findAll('svg')).toHaveLength(0)
    expect(aside.get('nav[aria-label="Primary"]').findAll('svg')).toHaveLength(3)
  })

  it('hands every link prop to the link, so a host can mark an entry', () => {
    expect(mountPinned().get('aside [data-nav-group="help"] a').attributes()).toHaveProperty('data-guide')
  })

  it('reports a press on a pinned entry to the host', async () => {
    const w = mountPinned()
    await w.get('aside [data-nav-group="help"]').findAllComponents(RouterLinkStub)[0]!.trigger('click')
    expect(w.emitted('navigate')?.[0]).toEqual([help[0]])
  })

  it('is in the drawer too, which closes on a press there', async () => {
    const w = mountPinned()
    const menu = await openDrawer(w)
    const entry = menu.querySelector<HTMLElement>('[data-nav-group="help"] [data-guide]')
    expect(entry).not.toBeNull()
    expect(menu.textContent!.indexOf('News')).toBeLessThan(menu.textContent!.indexOf('FOOTER'))

    entry!.click()
    await vi.waitFor(() => expect(drawer()).toBeNull(), { timeout: 5000 })
    expect(w.emitted('navigate')?.[0]).toEqual([help[0]])
  })

  it('takes no place in the bottom bar', () => {
    const w = mountPinned()
    expect(places(w)).toEqual(['Place 1', 'Place 2', 'Place 3'])
  })

  it('does not call for the last place by itself', () => {
    const w = mountPinned({ groups: groupsOf(main.slice(0, 5)) })
    expect(places(w)).toEqual(['Place 1', 'Place 2', 'Place 3', 'Place 4', 'Place 5'])
    expect(bar(w).find('[data-testid="bottom-more"]').exists()).toBe(false)
  })

  it('takes a place for an entry marked for the bar, after the entries above it', () => {
    const marked = [help[0]!, { ...help[1]!, bar: true }]
    expect(places(mountPinned({ groups: groupsOf(main.slice(0, 2), marked) }))).toEqual(['Place 1', 'Place 2', 'Newsunread'])

    const many = main.map((i) => (['k1', 'k2'].includes(i.key) ? { ...i, bar: true } : i))
    expect(places(mountPinned({ groups: groupsOf(many, marked) }))).toEqual(['Place 1', 'Place 2', 'Newsunread', 'More'])
  })

  it('has the last place stand for a pinned page the bar does not hold', () => {
    const w = mountPinned({ groups: groupsOf(main), currentKey: 'guide' })
    expect(places(w)).toEqual(['Place 1', 'Place 2', 'Place 3', 'Place 4', 'More'])
    expect(bar(w).get('[data-testid="bottom-more"]').attributes('aria-current')).toBe('page')
  })

  it('marks an entry that has a dot, with words a reader hears, and no other', () => {
    const aside = mountPinned().get('aside')
    const [guide, news] = aside.get('[data-nav-group="help"]').findAll('a')
    expect(news!.find('[data-nav-dot]').attributes('aria-hidden')).toBe('true')
    expect(news!.get('.sr-only').text()).toBe('unread')
    expect(guide!.find('[data-nav-dot]').exists()).toBe(false)
    expect(guide!.text()).toBe('Guide')
    expect(aside.findAll('[data-nav-dot]')).toHaveLength(1)
  })

  it('draws the dot in the drawer, and on an entry of the menu above and of the bar', async () => {
    const dotted = main.slice(0, 3).map((i) => (i.key === 'k2' ? { ...i, dot: true } : i))
    const w = mountPinned({ groups: groupsOf(dotted) })
    for (const where of [w.get('nav[aria-label="Primary"]'), bar(w)]) {
      const entry = where.findAll('a')[1]!
      expect(entry.find('[data-nav-dot]').exists()).toBe(true)
      expect(entry.get('.sr-only').text()).toBe('unread')
    }
    const menu = await openDrawer(w)
    expect(menu.querySelectorAll('[data-nav-dot]')).toHaveLength(2)
  })
})
