import { test, expect, state, sql, api, apiLogin, uiLogin } from './helpers';

// Members check in with the code on the gym's screen, exactly as the mobile app sends it, and
// the front desk marks who didn't come. Needs the accounts from 01- to 04-.
test.describe.configure({ mode: 'serial' });
const stamp = Date.now();
const name = `Check-in ${stamp}`;
let gymId: string;
let scheduleId: string;
let zone: string;

/** The gym's wall-clock time, this many minutes from now. */
const at = (minutes: number) =>
  new Date(Date.now() + minutes * 60_000).toLocaleString('sv-SE', { timeZone: zone }).replace(' ', 'T');

async function member() {
  const m = state.get('member');
  const t = await apiLogin(m.email, m.password);
  const me = await api('GET', '/members/me', { token: t.accessToken });
  return { token: t.accessToken, id: me.json.data.id as string, name: `${m.firstName} ${m.lastName}` };
}

test('a member scans the code on the screen, and the screen counts them in', async ({ page }) => {
  test.setTimeout(90_000);
  const o = state.get('owner');
  gymId = o.gymId;
  zone = sql(`select coalesce(nullif(timezone, ''), 'UTC') from gyms where id = '${gymId}'`);
  const owner = await apiLogin(o.email, o.password);
  const cls = await api('POST', '/classes', { token: owner.accessToken, body: { gymId, name, durationMinutes: 45, capacity: 5 } });
  expect(cls.status, cls.text).toBe(201);
  const s = await api('POST', '/class-schedules', { token: owner.accessToken, body: { gymId, classId: cls.json.data.id, startTime: at(10), endTime: at(55) } });
  expect(s.status, s.text).toBe(201);
  scheduleId = s.json.data.id;
  const m = await member();

  // The code is for staff only.
  expect((await api('GET', `/class-schedules/${scheduleId}/check-in-codes`, { token: m.token })).status).toBe(403);

  const staff = state.get('staff');
  await uiLogin(page, staff.email, staff.password);
  await expect(page).not.toHaveURL(/\/login/);
  const codes = page.waitForResponse(r => r.url().endsWith('/check-in-codes') && r.ok());
  await page.goto(`/class-check-in/${scheduleId}`);
  const code = (await (await codes).json()).data.codes[0];
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Check-in code' })).toBeVisible();
  await expect(page.getByText('0 of 0 checked in')).toBeVisible();

  const unbooked = await api('POST', '/bookings/check-in', { token: m.token, body: { scheduleId, code } });
  expect(unbooked.status).toBe(400);
  expect(unbooked.json.message).toContain("haven't booked");
  expect((await api('POST', '/bookings', { token: m.token, body: { gymId, memberId: m.id, scheduleId } })).status).toBe(201);
  const scanned = await api('POST', '/bookings/check-in', { token: m.token, body: { scheduleId, code } });
  expect(scanned.status, scanned.text).toBe(200);
  expect(scanned.json.data.checkedInAt).toBeTruthy();

  await expect(page.getByText('1 of 1 checked in')).toBeVisible({ timeout: 40_000 });
  await page.screenshot({ path: 'test-results/class-check-in.png' });
  await page.setViewportSize({ width: 375, height: 667 });
  await page.screenshot({ path: 'test-results/class-check-in-phone.png' });
});

test("the front desk opens the code from the calendar, and marks who didn't come", async ({ page }) => {
  sql(`update class_schedules set start_time = start_time - interval '20 minutes' where id = '${scheduleId}'`);
  const m = await member();
  const staff = state.get('staff');
  await uiLogin(page, staff.email, staff.password);
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto('/calendar');
  await page.locator('.fc-event', { hasText: name }).first().click();
  const bookings = page.getByRole('region', { name: 'Bookings' });
  await bookings.getByRole('button', { name: `${m.name} didn't come` }).click();
  // Now marked, so checking in is the way to undo it.
  await expect(bookings.getByRole('button', { name: `Check in ${m.name}` })).toBeVisible();
  await expect(bookings.getByRole('button', { name: `${m.name} didn't come` })).toHaveCount(0);
  expect(sql(`select status from class_bookings where class_schedule_id = '${scheduleId}'`)).toBe('NO_SHOW');
  await page.screenshot({ path: 'test-results/class-no-show.png' });
  await bookings.getByRole('button', { name: `Check in ${m.name}` }).click();
  await expect(bookings.getByText('Checked in', { exact: true })).toBeVisible();
  await bookings.getByRole('link', { name: 'Show check-in code' }).click();
  await expect(page).toHaveURL(new RegExp(`/class-check-in/${scheduleId}$`));
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page).toHaveURL(/\/calendar/);
});

test("a phone's own camera lands on a page that points to the app", async ({ page }) => {
  await page.goto(`/check-in/${scheduleId}?code=abc`);
  await expect(page.getByRole('heading', { name: 'Scan this code from the app' })).toBeVisible();
  await page.screenshot({ path: 'test-results/check-in-link.png' });
});
