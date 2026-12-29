import { test, expect } from '@playwright/test'
import { begin, button } from './flows'

test('Donations are optional. Payment links point at the creator and carry only the chosen amount in SEK', async ({
  context,
  page,
}) => {
  const exits: URL[] = []
  await context.route('https://www.paypal.com/**', async (route) => {
    exits.push(new URL(route.request().url()))
    await route.fulfill({ contentType: 'text/html', body: '<p>Outbound donation test</p>' })
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  const control = button(page, 'Donate via PayPal')
  await control.click()
  const panel = page.getByRole('dialog', { name: 'Support NEXTGEN PUTT' })
  await expect(panel).toBeVisible()
  expect(await panel.evaluate((el) => el.clientWidth >= el.scrollWidth)).toBe(true)
  await expect(button(page, '50 SEK')).toHaveAttribute('aria-pressed', 'true')
  const link = panel.getByRole('link')
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  for (const n of [50, 25, 100, 0]) {
    const pick = button(page, n ? n + ' SEK' : 'Other amount')
    await pick.click()
    await expect(pick).toHaveAttribute('aria-pressed', 'true')
    const url = new URL((await link.getAttribute('href'))!)
    expect(url.origin).toBe('https://www.paypal.com')
    expect(url.pathname).toBe('/cgi-bin/webscr')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      cmd: '_donations',
      business: 'johan.caripson@gmail.com',
      item_name: 'NEXTGEN PUTT',
      currency_code: 'SEK',
      ...(n ? { amount: n.toFixed(2) } : {}),
    })
  }
  expect(exits).toHaveLength(0)
  await button(page, '25 SEK').click()
  const opened = page.waitForEvent('popup')
  await link.click()
  const popup = await opened
  await expect(popup.getByText('Outbound donation test')).toBeVisible()
  expect(await popup.evaluate(() => window.opener === null)).toBe(true)
  await popup.close()
  expect(exits[0].searchParams.get('amount')).toBe('25.00')
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  const issues = await begin(page)
  await button(page, 'Settings').click()
  await button(page, 'Credits').click()
  await button(page, 'Donate via PayPal').click()
  await expect(panel).toBeVisible()
  await panel.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(panel).toBeHidden()
  await expect(page.getByText('Created by Johan Caripson', { exact: true })).toBeVisible()
  expect(exits).toHaveLength(1)
  expect(issues).toEqual([])
})
