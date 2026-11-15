import { test, expect } from '@playwright/test';
import { config } from '../server/config';

test.describe('real services through gateway', () => {
  test.skip(process.env.LIVE_API_TESTS !== '1', 'Enable explicitly against a running local stack.');
  test('subscription create, persist, versioned edit and delete', async ({ page }) => {
    await page.goto('/subscriptions');
    await page.getByRole('button', { name: 'Новая подписка', exact: true }).click();
    await page.getByRole('button', { name: 'Продолжить', exact: false }).click();
    const created = page.waitForResponse(r => r.url().endsWith('/api/me/subscriptions') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Подписаться', exact: true }).click();
    const response = await created; expect(response.ok()).toBeTruthy(); const subscription = await response.json();
    try {
      await page.reload(); await expect(page.locator('.subscription-card')).toHaveCount(1);
      await page.getByRole('button', { name: 'Изменить', exact: true }).click();
      await page.getByLabel('Что вам интересно').selectOption('concert');
      await page.getByRole('button', { name: 'Продолжить', exact: false }).click();
      const edited = page.waitForResponse(r => r.url().endsWith(`/api/me/subscriptions/${subscription.id}`) && r.request().method() === 'PUT');
      await page.getByRole('button', { name: 'Сохранить изменения', exact: true }).click();
      expect((await edited).ok()).toBeTruthy();
      await page.reload(); await expect(page.locator('.subscription-card')).toContainText('Концерты');
    } finally {
      const session = await (await page.request.get('/api/session')).json();
      expect((await page.request.delete(`/api/me/subscriptions/${subscription.id}`, { headers: { 'X-CSRF-Token': session.csrfToken } })).status()).toBe(204);
    }
  });
  test('moderator reads real events, sources, imports and references', async ({ page }) => {
    const failures: string[] = []; page.on('pageerror', e => failures.push(e.message));
    await page.goto('/admin'); await page.getByLabel('Пароль доступа').fill(config.adminPassword);
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Управление афишей' })).toBeVisible();
    await expect(page.getByText('Данные загружены с сервера.', { exact: false })).toBeVisible();
    await expect(page.locator('.admin-table tbody tr').first()).toBeVisible();
    await page.getByRole('button', { name: 'Проверить', exact: false }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible(); await page.getByText('История изменений', { exact: false }).click();
    await expect(page.locator('.audit-panel')).not.toContainText('Не получилось загрузить');
    await page.getByLabel('Закрыть окно').click();
    for (const tab of ['Источники', 'Импорт', 'Обращения', 'Справочники']) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      await expect(page.locator('.admin-page .error-state')).toHaveCount(0);
    }
    expect(failures).toEqual([]);
  });
  test('feedback persists idempotently and moderator can resolve it', async ({ page }) => {
    await page.goto('/feedback');
    const session = await (await page.request.get('/api/session')).json();
    const headers = { 'X-CSRF-Token': session.csrfToken, 'Idempotency-Key': crypto.randomUUID() };
    const data = { kind: 'question', subject: 'Техническая проверка интеграции', message: 'Автоматическая проверка связи сайта с API Gateway. Обработать как тестовое обращение.' };
    const first = await page.request.post('/api/me/feedback', { headers, data }); expect(first.ok()).toBeTruthy(); const feedback = await first.json();
    const repeated = await page.request.post('/api/me/feedback', { headers, data }); expect(repeated.ok()).toBeTruthy(); expect((await repeated.json()).id).toBe(feedback.id);
    const mine = await (await page.request.get('/api/me/feedback')).json(); expect(mine.items.some((x: {id:string})=>x.id===feedback.id)).toBeTruthy();
    expect((await page.request.post('/api/session/admin', { headers, data: {password: config.adminPassword} })).ok()).toBeTruthy();
    const reviewed = await page.request.patch(`/api/admin/feedback/${feedback.id}/review`, { headers, data: {expectedVersion:feedback.version,status:'resolved',note:'Сквозная техническая проверка завершена.'} }); expect(reviewed.ok()).toBeTruthy();
  });
});
