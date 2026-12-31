import { test, expect, type Page } from '@playwright/test'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = (p: Page, name: string) => button(p, name).click()
const field = (p: Page, name: string) => p.locator('dialog[open] [name="' + name + '"]')
const goto = async (p: Page, hash = '') => {
  await p.goto('/#' + hash)
  await expect(p.locator('.page')).toBeVisible()
}
const errors: string[] = []
test.beforeEach(({ page }) => {
  errors.length = 0
  page.on('pageerror', (err) => errors.push(err.message))
})
test.afterEach(() => expect(errors).toEqual([]))
test('recurrence, history, notes, calendar and archive', async ({ page: p }) => {
  await goto(p, 'tasks')
  await click(p, 'Add task')
  await field(p, 'title').fill('Study')
  await click(p, 'Save task')
  await click(p, 'Complete Study')
  await click(p, 'Dashboard')
  await expect(p.locator('.ring')).toHaveText('100%')
  await click(p, 'Daily Tracker')
  await click(p, 'Next')
  await expect(button(p, 'Complete Study')).toBeVisible()
  await click(p, 'Skip')
  await p.locator('textarea[name=note]').fill('Note for tomorrow')
  await click(p, 'Save note')
  await p.reload()
  await click(p, 'Next')
  await expect(p.locator('textarea[name=note]')).toHaveValue('Note for tomorrow')
  await click(p, 'Today')
  await expect(button(p, 'Reopen Study')).toBeVisible()
  await click(p, 'Calendar')
  for (const period of ['year', 'month', 'week', 'day'])
    await p.getByLabel('Period', { exact: true }).selectOption(period)
  await p.getByRole('button', { name: /^Study.*Completed/ }).click()
  await expect(p.locator('.reader')).toContainText('Completed')
  await click(p, 'Close')
  await click(p, 'Daily Tracker')
  await p.getByText('Study', { exact: true }).first().click()
  await click(p, 'Archive')
  await click(p, 'Archived')
  await p.getByRole('button', { name: /^Study Daily/ }).click()
  await click(p, 'Restore')
  await click(p, 'Analytics')
  await expect(p.locator('.ring')).toHaveText('100%')
})
test('transactions, analytic totals, filtered CSV, deletion', async ({ page: p }) => {
  await goto(p, 'finance')
  for (const [type, title, amount] of [
    ['Income', 'Salary', '5000'],
    ['Expense', 'Books', '23.55'],
  ]) {
    await click(p, 'Add transaction')
    await field(p, 'title').fill(title)
    await field(p, 'type').selectOption(type)
    await field(p, 'amount').fill(amount)
    await field(p, 'category').fill('Test')
    await click(p, 'Save transaction')
  }
  await expect(p.locator('.balance')).toContainText('4,976.45')
  await click(p, 'Dashboard')
  await click(p, 'View all Finances')
  await expect(p.locator('.reader-list button')).toHaveCount(2)
  await p.locator('.reader-list').getByText('Books').click()
  await expect(p.locator('.reader')).toContainText('23.55')
  await expect(p.locator('.reader')).toContainText('UPI')
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  await click(p, 'Finance Tracker')
  await p.getByLabel('Search records').fill('Books')
  await expect(p.locator('.balance')).toContainText('−'.replace('−', '-') + '₹23.55')
  const download = p.waitForEvent('download')
  await click(p, 'CSV')
  expect((await download).suggestedFilename()).toContain('finance.csv')
  await p.getByText('Books', { exact: true }).click()
  p.once('dialog', (d) => d.accept())
  await click(p, 'Delete')
  await expect(p.getByText('No matching transactions.')).toBeVisible()
})
test('knowledge files, fields, saved history, backup and restore', async ({ page: p }) => {
  await goto(p, 'knowledge')
  await click(p, 'Add entry')
  await field(p, 'title').fill('Research')
  await field(p, 'repository').fill('My shelf')
  await field(p, 'files').setInputFiles({
    name: 'sample.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('sample'),
  })
  await click(p, 'Add custom field')
  await p.getByLabel('Field name').fill('Version')
  await p.getByLabel('Value', { exact: true }).fill('2026')
  await click(p, 'Save entry')
  await p.getByText('Research', { exact: true }).click()
  await expect(p.getByText('sample.txt')).toBeVisible()
  await click(p, 'Mark completed')
  await click(p, 'Saved Content')
  await click(p, 'Add link')
  for (const key of ['thumbnail', 'sub', 'tags']) await expect(field(p, key)).toHaveCount(0)
  await field(p, 'category').click()
  await p.getByRole('option', { name: 'Education', exact: true }).click()
  await field(p, 'title').fill('Reference')
  await field(p, 'url').fill('https://example.org/test')
  await click(p, 'Save link')
  await click(p, 'Edit Reference')
  await expect(field(p, 'category')).toHaveValue('Education')
  for (const key of ['thumbnail', 'sub', 'tags']) await expect(field(p, key)).toBeVisible()
  await click(p, 'Close')
  await click(p, 'Favourite')
  await click(p, 'Favourites')
  await p.getByText('Reference').click()
  await click(p, 'Mark read')
  await click(p, 'View history')
  await expect(p.getByText('Reference')).toBeVisible()
  await click(p, 'Dashboard')
  for (const [widget, title, detail] of [
    ['Knowledge', 'Research', 'sample.txt'],
    ['Saved content', 'Reference', 'https://example.org/test'],
  ]) {
    await click(p, 'View all ' + widget)
    await p.locator('.reader-list').getByText(title).click()
    await expect(p.locator('.reader')).toContainText(detail)
    await expect(p.locator('.reader button')).toHaveCount(0)
    await p.keyboard.press('Escape')
    await p.keyboard.press('Escape')
  }
  await click(p, 'Saved Content')
  await click(p, 'View history')
  await expect(p.getByText('Reference')).toHaveCount(1)
  await click(p, 'Settings')
  await p.getByLabel('Theme', { exact: true }).selectOption('Dark')
  const download = p.waitForEvent('download')
  await click(p, 'JSON backup')
  const path = await (await download).path()
  await p.locator('#restore').setInputFiles(path)
  await click(p, 'Merge')
  await p.reload()
  await expect(p.locator('html')).toHaveClass('dark')
  await click(p, 'Analytics')
  await expect(p.locator('.balance').first()).toContainText('Entries completed1')
  await expect(p.locator('.balance').first()).toContainText('Watched or read1')
})
test('legacy migration, date and time, preset creation, trash and restore', async ({ page: p }) => {
  const initial = {
    categories: [{ id: 'c2', name: 'Games', subs: [{ id: 's1', name: 'UNO', tags: ['Gift'] }] }],
    items: [
      {
        id: 'old',
        name: 'Existing',
        date: '2035-01-30T09:30',
        repeat: 'Once',
        cat: 'c2',
        meta: { entity: 'UNO' },
      },
    ],
    trash: [],
  }
  await p.addInitScript((raw) => localStorage.setItem('remember.v1', JSON.stringify(raw)), initial)
  await goto(p)
  await expect(p.getByText('Existing')).toHaveCount(0)
  await click(p, 'View all Upcoming events')
  await p.getByText('Existing', { exact: true }).click()
  await expect(p.locator('.reader')).toContainText('Games')
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  await click(p, 'Countdowns & Events')
  await click(p, 'Reminder')
  await field(p, 'cat').selectOption('c2')
  await field(p, 'dateText').fill('23/07/2032')
  await field(p, 'timeText').fill('08:00 AM')
  await click(p, 'Save reminder')
  await click(p, 'List view')
  await expect(p.locator('#cards article')).toHaveCount(2)
  await p.locator('#cards article').first().getByText('Delete').click()
  await click(p, 'Recycle bin')
  await click(p, 'Restore')
  await click(p, 'Reminders')
  await expect(p.locator('#cards article')).toHaveCount(2)
  await p.reload()
  await expect(p.locator('.sub-item')).toHaveCount(2)
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('remember.v1')!))).toEqual(initial)
})
test('phone navigation, widgets and local offline reload', async ({ page: p, context }) => {
  await p.setViewportSize({ width: 375, height: 812 })
  await goto(p)
  await click(p, 'Customize')
  await click(p, 'Move Daily progress down')
  await click(p, 'Close')
  await expect(p.locator('.widget').first()).toContainText('Upcoming events')
  for (const name of [
    'Daily Tracker',
    'Finance Tracker',
    'Countdowns & Events',
    'Knowledge Repository',
    'Saved Content',
    'Calendar',
    'Analytics',
    'Settings',
    'Dashboard',
  ]) {
    await click(p, 'Menu')
    await click(p, name)
    await expect(p.locator('.top h2')).toHaveText(name)
    expect(await p.evaluate(() => document.querySelector('.body')!.scrollWidth)).toBeLessThanOrEqual(375)
  }
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await p.reload()
  await expect(p.locator('.widget').first()).toContainText('Upcoming events')
})

test('simulated Supabase account, explicit local import, sync conflict and recovery', async ({
  page: p,
}) => {
  let doc: any = null
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'test@example.org',
    role: 'authenticated',
    app_metadata: {},
    user_metadata: {},
  }
  await p.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname
    const response = (json: any, status = 200) => route.fulfill({ status, json })
    if (path.endsWith('/token'))
      return response({
        access_token: 'test-session',
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: 'test-refresh',
        user,
      })
    if (path.endsWith('/user')) return response(user)
    if (path.endsWith('/logout')) return response({})
    if (path.endsWith('trackit_read')) return response(doc)
    if (path.endsWith('trackit_save')) {
      const body = req.postDataJSON()
      if (body.expected !== (doc?.revision || 0)) return response({ message: 'trackit_conflict' }, 400)
      doc = { revision: body.expected + 1, workspace: body.workspace }
      return response(doc.revision)
    }
    return route.abort()
  })
  await goto(p, 'tasks')
  await click(p, 'Add task')
  await field(p, 'title').fill('Local task')
  await click(p, 'Save task')
  await click(p, 'Settings')
  await click(p, 'Sign in to sync')
  test.skip((await p.locator('dialog[open] [name=email]').count()) === 0, 'No Supabase configuration')
  await field(p, 'email').fill(user.email)
  await field(p, 'password').fill('mock-session-only')
  await click(p, 'Sign in')
  await expect(button(p, 'Manage account')).toBeVisible()
  await click(p, 'Daily Tracker')
  await expect(p.getByText('Local task')).toHaveCount(0)
  await click(p, 'Settings')
  await click(p, 'Import local workspace')
  await click(p, 'Merge')
  await expect.poll(() => doc?.revision).toBe(1)
  expect(doc.workspace.tasks[0].title).toBe('Local task')
  await p.reload()
  await click(p, 'Daily Tracker')
  await click(p, 'Complete Local task')
  await expect.poll(() => doc.revision).toBe(2)
  doc.revision++
  await click(p, 'Reopen Local task')
  await expect(p.getByRole('alert')).toContainText('Another device')
  p.on('dialog', (d) => d.accept())
  await click(p, 'Reload')
  await click(p, 'Settings')
  await click(p, 'Manage account')
  await click(p, 'Sign out on this device')
  await click(p, 'Daily Tracker')
  await expect(button(p, 'Complete Local task')).toBeVisible()
})

test('original file location offers a download and leaves source untouched', async ({ page: p }) => {
  const { pathToFileURL } = await import('node:url')
  const path = pathToFileURL(process.cwd() + '/index.html').href
  const raw = JSON.stringify({ categories: [], items: [], trash: [] })
  await p.addInitScript((value) => localStorage.setItem('remember.v1', value), raw)
  await p.goto(path)
  const result = p.waitForEvent('download')
  await click(p, 'Download countdown backup')
  expect((await result).suggestedFilename()).toEqual('Trackit-countdowns.json')
  expect(await p.evaluate(() => localStorage.getItem('remember.v1'))).toBe(raw)
})
test('event creation from events, popovers, title and saved preferences', async ({ page: p }) => {
  await goto(p, 'events')
  await click(p, 'Reminder')
  await field(p, 'dateText').fill('23/07/2032')
  await field(p, 'timeText').fill('08:00 AM')
  await field(p, 'name').fill('Team workshop')
  await click(p, 'Open calendar')
  await p.keyboard.press('Escape')
  await click(p, 'Open clock')
  await p.keyboard.press('Escape')
  await p.getByText('Cover & reminder').click()
  await field(p, 'notify').selectOption('15')
  await click(p, 'Save reminder')
  await click(p, 'Countdowns & Events')
  await expect(p.getByText('Team workshop', { exact: true })).toBeVisible()
  await click(p, 'Edit')
  await expect(field(p, 'notify')).toHaveValue('15')
  await p.keyboard.press('Escape')
  await p.locator('#cards').getByRole('button', { name: 'Complete', exact: true }).click()
  await click(p, 'History')
  await expect(p.getByText('Team workshop')).toBeVisible()
})

test('editable menus align with fields and accept keyboard, pointer and custom values', async ({
  page: p,
}) => {
  await goto(p, 'finance')
  await click(p, 'Add transaction')
  const method = field(p, 'method')
  const menu = p.getByRole('listbox', { name: 'Payment method' })
  await method.click()
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('option')).toHaveCount(4)
  const inputRect = (await method.boundingBox())!
  const menuRect = (await menu.boundingBox())!
  expect(Math.abs(menuRect.x - inputRect.x)).toBeLessThan(1)
  expect(Math.abs(menuRect.width - inputRect.width)).toBeLessThan(1)
  expect(menuRect.y).toBeGreaterThan(inputRect.y + inputRect.height)
  await menu.getByText('Cash', { exact: true }).click()
  await expect(method).toHaveValue('Cash')
  await method.fill('ca')
  await expect(menu.getByRole('option')).toHaveCount(2)
  await method.press('ArrowDown')
  await method.press('ArrowDown')
  await method.press('Enter')
  await expect(method).toHaveValue('Card')
  await method.click()
  await method.press('Escape')
  await expect(menu).toBeHidden()
  await expect(method).toBeVisible()
  await method.fill('Mobile wallet')
  await field(p, 'title').fill('Coffee')
  await field(p, 'amount').fill('80')
  await click(p, 'Save transaction')
  await expect(p.getByText(/Mobile wallet/)).toBeVisible()
  await p.setViewportSize({ width: 375, height: 630 })
  await click(p, 'Add transaction')
  await field(p, 'category').click()
  const categories = p.getByRole('listbox', { name: 'Category', exact: true })
  await expect(categories).toBeVisible()
  const box = (await categories.boundingBox())!
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(630)
  await categories.getByText('Food', { exact: true }).click()
  await expect(field(p, 'category')).toHaveValue('Food')
})

test('dashboard summaries, searchable lists and details are read-only', async ({ page: p }) => {
  await goto(p, 'tasks')
  await click(p, 'Add task')
  await field(p, 'title').fill('Morning walk')
  await field(p, 'notes').fill('Bring water')
  await field(p, 'reminder').fill('08:00')
  await click(p, 'Save task')
  await click(p, 'Dashboard')
  await expect(p.locator('.view-all')).toHaveCount(6)
  await expect(p.getByText('Morning walk')).toHaveCount(0)
  await expect(p.getByRole('button', { name: /quick add|add task|edit|delete/i })).toHaveCount(0)
  for (const name of [
    'View all Daily progress',
    'View all Activity streaks',
    'Search',
    'Notifications',
  ]) {
    await click(p, name)
    const search = p.getByLabel('Search records')
    if (name !== 'Notifications') await search.fill('Morning')
    await p.getByRole('button', { name: /Morning walk/ }).click()
    await expect(p.locator('.reader')).toContainText('Bring water')
    await expect(p.locator('.reader')).toContainText('08:00')
    await expect(
      p.getByRole('dialog', { name: 'Morning walk' }).locator('button, input, textarea, select'),
    ).toHaveCount(1)
    await p.keyboard.press('Escape')
    if (name !== 'Notifications') await expect(search).toHaveValue('Morning')
    await p.keyboard.press('Escape')
  }
  await click(p, 'Daily Tracker')
  await expect(button(p, 'Complete Morning walk')).toBeVisible()
})

test('online dashboard ignores stale offline HTML without losing local records', async ({ page: p }) => {
  await goto(p, 'tasks')
  await click(p, 'Add task')
  await field(p, 'title').fill('Saved before upgrade')
  await click(p, 'Save task')
  await click(p, 'Dashboard')
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }),
      )
    const key = (await caches.keys()).find((k) => k.startsWith('trackit-shell-'))!
    const shell = await caches.open(key)
    await shell.put(
      '/index.html',
      new Response('<button>Add task</button>', { headers: { 'content-type': 'text/html' } }),
    )
  })
  await p.reload()
  await expect(p.locator('.view-all')).toHaveCount(6)
  await expect(button(p, 'Add task')).toHaveCount(0)
  await click(p, 'View all Daily progress')
  await expect(p.getByText('Saved before upgrade')).toBeVisible()
})

test('dashboard responds to screen width and keeps the unlabeled search shortcut', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1264, height: 715 })
  await goto(p)
  await expect(p.locator('.top')).not.toContainText('Ctrl K')
  await p.keyboard.press('Control+k')
  await expect(p.getByRole('dialog', { name: 'Search workspace' })).toBeVisible()
  await p.keyboard.press('Escape')
  for (const [width, columns] of [
    [1264, 3],
    [1024, 2],
    [768, 2],
    [390, 1],
    [320, 1],
  ]) {
    await p.setViewportSize({ width, height: 715 })
    const layout = await p.locator('.widgets').evaluate((el) => ({
      columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
      overflow: el.scrollWidth - el.clientWidth,
      bottom: el.getBoundingClientRect().bottom,
    }))
    expect(layout.columns).toBe(columns)
    expect(layout.overflow).toBeLessThanOrEqual(1)
    if (width === 1264) expect(layout.bottom).toBeLessThanOrEqual(715)
  }
})
