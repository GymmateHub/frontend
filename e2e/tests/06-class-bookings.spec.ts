import { test, expect, state, sql, api, apiLogin, uiLogin } from './helpers';

// The whole booking flow: the member uses the API exactly as the mobile app does, the front
// desk uses the dashboard. Needs the accounts from 01- to 04-.
test.describe.configure({ mode: 'serial' });
const stamp = Date.now();
let gymId: string;
let classId: string;
let scheduleId: string;

/** Local date-time `days` from now at 18:00, as the dashboard sends it. */
const at = (days: number, time: string) => `${new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)}T${time}`;

async function member() {
  const m = state.get('member');
  const t = await apiLogin(m.email, m.password);
  const me = await api('GET', '/members/me', { token: t.accessToken });
  expect(me.status, me.text).toBe(200);
  return { token: t.accessToken, id: me.json.data.id as string, name: `${m.firstName} ${m.lastName}` };
}

async function openSession(page: import('@playwright/test').Page, name: string) {
  await page.goto('/calendar');
  await expect(page.locator('.fc-day').first()).toBeVisible();
  const day = page.locator(`.fc-day[data-date="${at(2, '').slice(0, 10)}"]`);
  // The month grid also shows the first days of the next month, but not always the one we need.
  if (!(await day.count())) await page.locator('.fc-next-button').click();
  await day.locator('.fc-event', { hasText: name }).click();
  await expect(page.getByRole('region', { name: 'Bookings' })).toBeVisible();
}

test('owner schedules a class with one place', async () => {
  const o = state.get('owner');
  const t = await apiLogin(o.email, o.password);
  gymId = o.gymId;
  // Without a category, as the dashboard creates classes.
  const cls = await api('POST', '/classes', { token: t.accessToken, body: { gymId, categoryId: 'general', name: `Solo ${stamp}`, durationMinutes: 45, capacity: 1 } });
  expect(cls.status, cls.text).toBe(201);
  classId = cls.json.data.id;
  const s = await api('POST', '/class-schedules', { token: t.accessToken, body: { gymId, classId, startTime: at(2, '18:00:00'), endTime: at(2, '18:45:00') } });
  expect(s.status, s.text).toBe(201);
  scheduleId = s.json.data.id;
});

test('a member finds the session and books it; the class is then full', async () => {
  const m = await member();
  const list = await api('GET', `/class-schedules/gym/${gymId}`, { token: m.token });
  expect(list.json.data.find((s: any) => s.id === scheduleId)).toMatchObject({ classId, bookedCount: 0, status: 'SCHEDULED' });

  const booked = await api('POST', '/bookings', { token: m.token, body: { gymId, memberId: m.id, scheduleId } });
  expect(booked.status, booked.text).toBe(201);
  expect(booked.json.data.status).toBe('CONFIRMED');
  expect((await api('GET', `/class-schedules/${scheduleId}`, { token: m.token })).json.data.bookedCount).toBe(1);

  const o = state.get('owner');
  const owner = await apiLogin(o.email, o.password);
  const other = await api('POST', '/members', { token: owner.accessToken, body: { gymId, email: `second.${stamp}@e2e.test`, firstName: 'Second', lastName: `Member${stamp}` } });
  expect(other.status, other.text).toBeLessThan(300);
  const refused = await api('POST', '/bookings', { token: owner.accessToken, body: { gymId, memberId: other.json.data.id, scheduleId } });
  expect(refused.status).toBe(400);
  expect(refused.json.message).toBe('This class is full');
  expect(sql(`select count(*) from class_bookings where status = 'WAITLISTED'`), 'there is no waitlist').toBe('0');
});

test('the front desk sees the booking, cancels it and books someone else', async ({ page }) => {
  const staff = state.get('staff');
  const m = await member();
  await uiLogin(page, staff.email, staff.password);
  await expect(page).not.toHaveURL(/\/login/);
  await openSession(page, `Solo ${stamp}`);
  const bookings = page.getByRole('region', { name: 'Bookings' });
  await expect(bookings.getByText('1 of 1 booked · Full')).toBeVisible();
  await expect(bookings.getByText(m.name)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save Changes' }), 'staff cannot edit the schedule').toHaveCount(0);

  await bookings.getByRole('button', { name: `Cancel ${m.name}'s booking` }).click();
  await bookings.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(bookings.getByText('0 of 1 booked')).toBeVisible();
  const mine = await api('GET', `/bookings/member/${m.id}`, { token: m.token });
  expect(mine.json.data.find((b: any) => b.classScheduleId === scheduleId).status, 'the member sees it cancelled').toBe('CANCELLED');

  await bookings.getByLabel('Book a member').fill(`second.${stamp}`);
  await bookings.getByRole('button', { name: `Book Second Member${stamp}` }).click();
  await expect(bookings.getByText('1 of 1 booked · Full')).toBeVisible();

  await bookings.getByRole('button', { name: `Check in Second Member${stamp}` }).click();
  await expect(bookings.getByText('Checked in', { exact: true })).toBeVisible();
  await bookings.getByRole('button', { name: `Check out Second Member${stamp}` }).click();
  await expect(bookings.getByText('Attended')).toBeVisible();
});

test('a session that has started takes no bookings', async () => {
  const o = state.get('owner');
  const owner = await apiLogin(o.email, o.password);
  const past = await api('POST', '/class-schedules', { token: owner.accessToken, body: { gymId, classId, startTime: at(-2, '18:00:00'), endTime: at(-2, '18:45:00') } });
  expect(past.status, past.text).toBe(201);
  const m = await member();
  const r = await api('POST', '/bookings', { token: m.token, body: { gymId, memberId: m.id, scheduleId: past.json.data.id } });
  expect(r.status).toBe(400);
  expect(r.json.message).toBe('This class has already started');
});

test('deleting a booked session warns first', async ({ page }) => {
  const o = state.get('owner');
  await uiLogin(page, o.email, o.password);
  await expect(page).toHaveURL(/\/dashboard/);
  await openSession(page, `Solo ${stamp}`);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('1 member is booked');
  await page.getByRole('button', { name: 'Delete anyway' }).click();
  await expect.poll(() => sql(`select count(*) from class_schedules where id = '${scheduleId}'`)).toBe('0');
});
