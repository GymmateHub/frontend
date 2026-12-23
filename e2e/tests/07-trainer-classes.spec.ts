import { test, expect, state, sql, api, apiLogin, uiLogin, field } from './helpers';

// Trainers take free sessions and run them; the owner assigns them on the calendar.
// Needs the accounts from 01- to 04-.
test.describe.configure({ mode: 'serial' });
const stamp = Date.now();
const name = `Flow ${stamp}`;
let gymId: string;
let scheduleId: string;

const at = (days: number, time: string) => `${new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)}T${time}`;

async function loginTrainer(page: import('@playwright/test').Page) {
  const t = state.get('trainer');
  await uiLogin(page, t.email, t.password);
  await expect(page).toHaveURL(/\/my-classes/);
}

test('a trainer takes a free session, checks a member in and cannot change the timetable', async ({ page }) => {
  const o = state.get('owner');
  gymId = o.gymId;
  const owner = await apiLogin(o.email, o.password);
  const cls = await api('POST', '/classes', { token: owner.accessToken, body: { gymId, name, durationMinutes: 45, capacity: 5 } });
  expect(cls.status, cls.text).toBe(201);
  const s = await api('POST', '/class-schedules', { token: owner.accessToken, body: { gymId, classId: cls.json.data.id, startTime: at(3, '18:00:00'), endTime: at(3, '18:45:00') } });
  expect(s.status, s.text).toBe(201);
  scheduleId = s.json.data.id;

  await loginTrainer(page);
  const free = page.getByRole('region', { name: 'Free to take' });
  await free.getByRole('button', { name: new RegExp(`^Take ${name}`) }).click();
  const mine = page.getByRole('region', { name: 'Coming up' });
  await expect(mine.getByText(name)).toBeVisible();
  await expect(free.getByText(name)).toHaveCount(0);

  const m = state.get('member');
  await mine.getByRole('button', { name: new RegExp(`^Bookings for ${name}`) }).click();
  const bookings = page.getByRole('region', { name: 'Bookings' });
  await bookings.getByLabel('Book a member').fill(m.email);
  await bookings.getByRole('button', { name: `Book ${m.firstName} ${m.lastName}` }).click();
  await bookings.getByRole('button', { name: `Check in ${m.firstName} ${m.lastName}` }).click();
  await expect(bookings.getByText('Checked in', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/my-classes-bookings.png' });
  await page.keyboard.press('Escape');
  await page.screenshot({ path: 'test-results/my-classes.png', fullPage: true });

  const t = await apiLogin(state.get('trainer').email, state.get('trainer').password);
  expect((await api('DELETE', `/class-schedules/${scheduleId}`, { token: t.accessToken })).status).toBe(403);
});

test('the owner sees the trainer on the calendar and takes the session away', async ({ page }) => {
  const o = state.get('owner');
  await uiLogin(page, o.email, o.password);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto('/calendar');
  await expect(page.locator('.fc-day').first()).toBeVisible();
  const day = page.locator(`.fc-day[data-date="${at(3, '').slice(0, 10)}"]`);
  if (!(await day.count())) await page.locator('.fc-next-button').click();
  await day.locator('.fc-event', { hasText: `${name} · Trainer Tester` }).click();
  await page.screenshot({ path: 'test-results/calendar-trainer.png' });
  await field(page, 'Trainer').selectOption({ label: 'No trainer yet' });
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect.poll(() => sql(`select trainer_id is null from class_schedules where id = '${scheduleId}'`)).toBe('t');
});

test('a trainer takes it again and hands it back', async ({ page }) => {
  await loginTrainer(page);
  await page.getByRole('button', { name: new RegExp(`^Take ${name}`) }).click();
  await page.getByRole('button', { name: new RegExp(`^Hand back ${name}`) }).click();
  await page.getByRole('button', { name: 'Yes, hand it back' }).click();
  await expect(page.getByRole('region', { name: 'Free to take' }).getByText(name)).toBeVisible();
});
