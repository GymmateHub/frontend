import { test, expect, state, sql, api, apiLogin, uiLogin, field } from './helpers';

// Staff run a challenge that a member joins from the app. Needs the accounts from 01- to 04-.
test('a trainer creates a challenge, sees who joined, edits it and deletes it', async ({ page }) => {
  const title = `Sprint ${Date.now()}`;
  const t = state.get('trainer');
  await uiLogin(page, t.email, t.password);
  await expect(page).toHaveURL(/\/my-classes/);
  await page.goto('/challenges');
  await page.getByRole('button', { name: 'Create Challenge' }).first().click();
  await field(page, 'Challenge Title').fill(title);
  await field(page, 'Classes to Attend').fill('3');
  await page.screenshot({ path: 'test-results/challenge-form.png' });
  await page.getByRole('button', { name: 'Create Challenge', exact: true }).last().click();
  await expect(page.getByRole('button', { name: `Participants of ${title}` })).toBeVisible();

  const id = sql(`select id from challenges where title = '${title}'`);
  const m = state.get('member');
  const member = await apiLogin(m.email, m.password);
  const joined = await api('POST', `/challenges/${id}/join`, { token: member.accessToken });
  expect(joined.status, joined.text).toBe(200);

  await page.reload();
  await expect(page.getByText('1 joined')).toBeVisible();
  await page.screenshot({ path: 'test-results/challenges.png', fullPage: true });
  await page.getByRole('button', { name: `Participants of ${title}` }).click();
  await expect(page.getByRole('listitem').filter({ hasText: `${m.firstName} ${m.lastName}` })).toContainText('of 3 classes');
  await page.screenshot({ path: 'test-results/challenge-participants.png' });
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: `Edit ${title}` }).click();
  await field(page, 'Classes to Attend').fill('5');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect.poll(() => sql(`select target_classes from challenges where id = '${id}'`)).toBe('5');

  await page.getByRole('button', { name: `Edit ${title}` }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText(/1 member has joined/)).toBeVisible();
  await page.getByRole('button', { name: 'Delete anyway' }).click();
  await expect(page.getByText(title)).toHaveCount(0);
  expect(sql(`select count(*) from challenges where id = '${id}'`)).toBe('0');
});
