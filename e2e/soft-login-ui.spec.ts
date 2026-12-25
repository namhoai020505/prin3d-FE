import { expect, test } from '@playwright/test';
import path from 'node:path';

const shotDir = process.env.SOFT_UI_SHOT_DIR || '';

test.describe('Soft UI LoginModal Verification', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      const origin = route.request().headers().origin || 'http://localhost:5173';
      const cors = {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': '*',
      };
      if (route.request().method() === 'OPTIONS') {
        return route.fulfill({ status: 204, headers: cors });
      }
      if (url.pathname === '/api/auth/login') {
        return route.fulfill({
          status: 200,
          headers: cors,
          json: {
            accessToken: 'e30.eyJzdWIiOiJ1c2VyLTEiLCJyb2xlIjoiY3VzIiwiZXhwIjo0MTAyNDQ0ODAwfQ.sig',
            refreshToken: 'mock-refresh',
            user: {
              id: 'user-1',
              email: 'demo@theboys.vn',
              fullName: 'Hoai Nam',
              role: 'Customer',
            },
          },
        });
      }
      return route.fulfill({ status: 200, headers: cors, json: [] });
    });
  });

  test('renders Soft UI Light/Dark modes, progressive Login & Signup steps, and success medallion', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.goto('/login');
    await expect(page).toHaveURL(/\/$/);

    // 1. Light Mode initial step (Email)
    const root = page.locator('.soft-auth-root');
    await expect(root).toHaveAttribute('data-theme', 'light');
    const emailInput = page.getByPlaceholder('email@domain.com', { exact: true });
    await expect(emailInput).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Chào mừng trở lại' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Đăng nhập bằng Google' })).toBeVisible();

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-login-light-email.png') });
    }

    // 2. Enter email and advance to Password step
    await emailInput.fill('demo@theboys.vn');
    await page.locator('button[type="submit"]').click();

    const passwordInput = page.getByPlaceholder('••••••••••••', { exact: true });
    await expect(passwordInput).toBeVisible();
    await expect(page.getByRole('button', { name: /demo@theboys\.vn/ })).toBeVisible();

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-login-light-password.png') });
    }

    // 3. Toggle to Dark Mode
    const themeSwitch = page.getByRole('switch');
    await themeSwitch.click();
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await page.waitForTimeout(350);

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-login-dark-password.png') });
    }

    // 4. Switch to Signup ("Đăng ký") tab in Dark Mode and test 3-step progression
    await root.getByRole('button', { name: 'Đăng ký', exact: true }).click();
    await expect(root.getByRole('heading', { name: 'Tạo tài khoản' })).toBeVisible();
    const nameInput = root.getByPlaceholder('Nguyễn Văn A', { exact: true });
    await expect(nameInput).toBeVisible();
    await nameInput.fill('Hoai Nam');

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-signup-dark-name.png') });
    }

    await root.locator('button[type="submit"]').click();
    await expect(root.getByPlaceholder('email@domain.com', { exact: true })).toBeVisible();

    // 5. Switch back to Login, complete full login flow and verify success medallion state
    await root.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await root.getByPlaceholder('email@domain.com', { exact: true }).fill('demo@theboys.vn');
    await root.locator('button[type="submit"]').click();
    await root.getByPlaceholder('••••••••••••', { exact: true }).fill('Admin@123456');
    await root.locator('button[type="submit"]').click();

    await expect(root.getByRole('heading', { name: 'Bạn đã đăng nhập' })).toBeVisible();
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-login-dark-success.png') });
    }

    // Modal closes cleanly after celebration delay
    await expect(root).toBeHidden({ timeout: 5000 });
  });
});
