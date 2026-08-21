import {
  ChatResponseSchema,
  TickResponseSchema,
  WorldResponseSchema
} from '@aitown/contracts';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Route } from '@playwright/test';

const ARTIFACT_DIR = path.resolve('tests/e2e/artifacts');

test.use({ trace: 'on' });

test.beforeAll(async () => {
  await mkdir(ARTIFACT_DIR, { recursive: true });
});

test('no-key player flow uses backend results for town, tick, details and persona-distinct chat', async ({
  page
}) => {
  const initialWorldResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/world') && response.request().method() === 'GET'
  );

  await page.goto('/');
  const initialHttpResponse = await initialWorldResponse;
  expect(initialHttpResponse.ok()).toBeTruthy();
  const initialWorldResult = WorldResponseSchema.safeParse(await initialHttpResponse.json());
  expect(initialWorldResult.success).toBeTruthy();
  if (!initialWorldResult.success) throw new Error('world contract assertion failed');
  const initialWorld = initialWorldResult.data;

  await expect(page.getByRole('heading', { name: initialWorld.townName })).toBeVisible();
  await expect(page.locator('.town-clock').getByText(String(initialWorld.turn), { exact: true })).toBeVisible();
  await expect(page.locator('[data-location-id]')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^选择 / })).toHaveCount(2);
  for (const location of initialWorld.locations) {
    const locationCard = page.locator(`[data-location-id="${location.id}"]`);
    await expect(locationCard).toContainText(location.name);
    for (const npc of initialWorld.npcs.filter((candidate) => candidate.locationId === location.id)) {
      await expect(locationCard).toContainText(npc.name);
    }
  }
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'town.png'), fullPage: true });

  await page.getByRole('button', { name: /选择 林夏/ }).click();
  await expect(page.getByRole('heading', { name: '林夏', exact: true })).toBeVisible();
  await expect(page.getByText('最近三条记录')).toBeVisible();
  await expect(page.locator('.action-history li')).toHaveCount(3);
  await expect(page.getByText('热情、健谈，喜欢照顾邻里')).toBeVisible();

  const tickResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/world/tick') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: '推进回合' }).click();
  const tickHttpResponse = await tickResponsePromise;
  expect(tickHttpResponse.ok()).toBeTruthy();
  const tickResult = TickResponseSchema.safeParse(await tickHttpResponse.json());
  expect(tickResult.success).toBeTruthy();
  if (!tickResult.success) throw new Error('tick contract assertion failed');
  const tick = tickResult.data;

  expect(tick.world.turn).toBe(initialWorld.turn + 1);
  expect(tick.actions).toHaveLength(initialWorld.npcs.length);
  for (const previousNpc of initialWorld.npcs) {
    const updatedNpc = tick.world.npcs.find((candidate) => candidate.id === previousNpc.id);
    expect(updatedNpc).toBeDefined();
    expect(
      updatedNpc!.locationId !== previousNpc.locationId ||
        updatedNpc!.status !== previousNpc.status ||
        updatedNpc!.currentAction !== previousNpc.currentAction
    ).toBeTruthy();
  }
  await expect(page.locator('.town-clock').getByText(String(tick.world.turn), { exact: true })).toBeVisible();
  const actionTelegram = page.getByRole('region', { name: '行动电报' });
  await expect(actionTelegram).toBeVisible();
  for (const action of tick.actions) {
    const matchingReason = actionTelegram.getByText(action.decision.reason, { exact: true });
    await expect(matchingReason).toHaveCount(1);
    await expect(matchingReason).toBeVisible();
  }
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'action.png'), fullPage: true });

  const playerMessage = '今天过得怎么样？';
  const linChatResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/npcs/lin-xia/chat') &&
      response.request().method() === 'POST'
  );
  await page.getByLabel('对话消息').fill(playerMessage);
  await page.getByRole('button', { name: /发送/ }).click();
  const linChatHttpResponse = await linChatResponsePromise;
  expect(linChatHttpResponse.ok()).toBeTruthy();
  const linChatResult = ChatResponseSchema.safeParse(await linChatHttpResponse.json());
  expect(linChatResult.success).toBeTruthy();
  if (!linChatResult.success) throw new Error('Lin Xia chat contract assertion failed');
  expect(linChatResult.data.mode).toBe('mock');
  await expect(page.getByText(linChatResult.data.reply, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /选择 顾川/ }).click();
  await expect(page.getByRole('heading', { name: '顾川', exact: true })).toBeVisible();
  const guChatResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/npcs/gu-chuan/chat') &&
      response.request().method() === 'POST'
  );
  await page.getByLabel('对话消息').fill(playerMessage);
  await page.getByRole('button', { name: /发送/ }).click();
  const guChatHttpResponse = await guChatResponsePromise;
  expect(guChatHttpResponse.ok()).toBeTruthy();
  const guChatResult = ChatResponseSchema.safeParse(await guChatHttpResponse.json());
  expect(guChatResult.success).toBeTruthy();
  if (!guChatResult.success) throw new Error('Gu Chuan chat contract assertion failed');
  expect(guChatResult.data.mode).toBe('mock');
  expect(guChatResult.data.reply).not.toBe(linChatResult.data.reply);
  await expect(page.getByText(guChatResult.data.reply, { exact: true })).toBeVisible();
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'chat.png'), fullPage: true });
});

test('world API failure is visible and recovers after the temporary route override is removed', async ({
  page
}) => {
  const worldPattern = '**/api/world';
  const temporaryFailure = async (route: Route) => {
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        error: { code: 'WORLD_UNAVAILABLE', message: 'Temporary E2E failure' }
      })
    });
  };
  await page.route(worldPattern, temporaryFailure);

  await page.goto('/');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('无法读取小镇近况');
  await expect(page.getByRole('button', { name: '重试' })).toBeVisible();

  await page.unroute(worldPattern, temporaryFailure);
  const recoveredWorldResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/world') && response.request().method() === 'GET'
  );
  await page.getByRole('button', { name: '重试' }).click();
  const response = await recoveredWorldResponse;
  expect(response.ok()).toBeTruthy();
  const parsed = WorldResponseSchema.safeParse(await response.json());
  expect(parsed.success).toBeTruthy();
  if (!parsed.success) throw new Error('recovered world contract assertion failed');

  await expect(page.getByRole('heading', { name: parsed.data.townName })).toBeVisible();
  await expect(alert).toBeHidden();
});
