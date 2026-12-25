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

    // 1. Light Mode initial step (Email): vermilion #B83B2A accent & 0% empty ring before typing
    const root = page.locator('.soft-auth-root');
    const medallion = root.locator('.soft-medallion');
    await expect(root).toHaveAttribute('data-theme', 'light');
    const lightAccent = await root.evaluate((el) =>
      getComputedStyle(el).getPropertyValue('--soft-accent').trim().toUpperCase(),
    );
    expect(lightAccent).toBe('#B83B2A');
    await expect(medallion).toHaveAttribute('data-progress', '0.000');

    const emailInput = page.getByPlaceholder('email@domain.com', { exact: true });
    await expect(emailInput).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Chào mừng trở lại' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Đăng nhập bằng Google' })).toBeVisible();

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-login-light-empty.png') });
    }

    // 1b. Verify ring advances incrementally as characters are typed
    await emailInput.pressSequentially('demo', { delay: 30 });
    const partialEmailProgress = Number(await medallion.getAttribute('data-progress'));
    expect(partialEmailProgress).toBeGreaterThan(0.05);
    expect(partialEmailProgress).toBeLessThan(0.25);

    await emailInput.pressSequentially('@theboys.vn', { delay: 20 });
    const fullEmailProgress = Number(await medallion.getAttribute('data-progress'));
    expect(fullEmailProgress).toBeGreaterThan(partialEmailProgress);
    expect(fullEmailProgress).toBeCloseTo(0.5, 2);

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-login-light-email-typed.png') });
    }

    // 2. Advance to Password step and verify progress climbs per character from 0.50 -> 0.95
    await page.locator('button[type="submit"]').click();

    const passwordInput = page.getByPlaceholder('••••••••••••', { exact: true });
    await expect(passwordInput).toBeVisible();
    await expect(page.getByRole('button', { name: /demo@theboys\.vn/ })).toBeVisible();
    expect(Number(await medallion.getAttribute('data-progress'))).toBeCloseTo(0.5, 2);

    await passwordInput.pressSequentially('Abcd', { delay: 25 });
    const partialPassProgress = Number(await medallion.getAttribute('data-progress'));
    expect(partialPassProgress).toBeGreaterThan(0.6);
    expect(partialPassProgress).toBeLessThan(0.8);

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-login-light-password.png') });
    }

    // 3. Toggle to Dark Mode and verify vermilion-coral accent
    const themeSwitch = page.getByRole('switch');
    await themeSwitch.click();
    await expect(root).toHaveAttribute('data-theme', 'dark');
    const darkAccent = await root.evaluate((el) =>
      getComputedStyle(el).getPropertyValue('--soft-accent').trim().toUpperCase(),
    );
    expect(darkAccent).toBe('#E05A47');
    await page.waitForTimeout(350);

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-login-dark-password.png') });
    }

    // 4. Verify smooth sliding pill between "Đăng nhập" and "Đăng ký" (persistent .soft-thumb slides right)
    const segThumb = root.locator('.soft-auth-card .soft-inset > .soft-thumb');
    const leftXBefore = (await segThumb.boundingBox())?.x ?? 0;

    await root.getByRole('button', { name: 'Đăng ký', exact: true }).click();
    await expect(root.getByRole('heading', { name: 'Tạo tài khoản' })).toBeVisible();
    await page.waitForTimeout(400);
    const rightXAfter = (await segThumb.boundingBox())?.x ?? 0;
    expect(rightXAfter - leftXBefore).toBeGreaterThan(95);

    // Signup step 0 starts at 0.000 before typing and grows per character
    await expect(medallion).toHaveAttribute('data-progress', '0.000');
    const nameInput = root.getByPlaceholder('Nguyễn Văn A', { exact: true });
    await expect(nameInput).toBeVisible();
    await nameInput.pressSequentially('Hoai Nam', { delay: 25 });
    const nameProgress = Number(await medallion.getAttribute('data-progress'));
    expect(nameProgress).toBeGreaterThan(0.2);
    expect(nameProgress).toBeLessThanOrEqual(0.34);

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-signup-dark-name.png') });
    }

    await root.locator('button[type="submit"]').click();
    await expect(root.getByPlaceholder('email@domain.com', { exact: true })).toBeVisible();

    // 5. Switch back to Login (verify pill slides back left), complete full login & verify success medallion
    await root.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.waitForTimeout(400);
    const leftXReturned = (await segThumb.boundingBox())?.x ?? 0;
    expect(Math.abs(leftXReturned - leftXBefore)).toBeLessThan(3);

    await root.getByPlaceholder('email@domain.com', { exact: true }).fill('demo@theboys.vn');
    await root.locator('button[type="submit"]').click();
    await root.getByPlaceholder('••••••••••••', { exact: true }).fill('Admin@123456');
    await root.locator('button[type="submit"]').click();

    await expect(root.getByRole('heading', { name: 'Bạn đã đăng nhập' })).toBeVisible();
    await expect(medallion).toHaveAttribute('data-progress', '1.000');
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-login-dark-success.png') });
    }

    // Modal closes cleanly after celebration delay
    await expect(root).toBeHidden({ timeout: 5000 });
  });

  test('shows clean inline error with zero scrollbar and zero default toast on 401/423', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.route('**/api/auth/login', async (route) => {
      const origin = route.request().headers().origin || 'http://localhost:5173';
      const cors = {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': '*',
      };
      if (route.request().method() === 'OPTIONS') {
        return route.fulfill({ status: 204, headers: cors });
      }
      const body = route.request().postDataJSON() as { password?: string };
      if (body?.password === 'LockedAccount!1') {
        return route.fulfill({
          status: 423,
          headers: cors,
          json: { detail: 'Tài khoản tạm thời bị khóa do nhập sai nhiều lần. Vui lòng thử lại sau.' },
        });
      }
      return route.fulfill({
        status: 401,
        headers: cors,
        json: { detail: 'Invalid email or password.' },
      });
    });

    await page.goto('/login');
    const root = page.locator('.soft-auth-root');
    const card = root.locator('.soft-auth-card');
    await root.getByPlaceholder('email@domain.com', { exact: true }).fill('namhoai020505@gmail.com');
    await root.locator('button[type="submit"]').click();

    const passInput = root.getByPlaceholder('••••••••••••', { exact: true });
    await passInput.fill('WrongPassword123');
    await root.locator('button[type="submit"]').click();

    // 1. Inline alert visible inside subtitle slot + ZERO default corner toast
    const inlineAlert = root.getByRole('alert');
    await expect(inlineAlert).toBeVisible();
    await expect(inlineAlert).toContainText('Email hoặc mật khẩu không chính xác');
    await page.waitForTimeout(250);
    await expect(page.locator('.Toastify__toast')).toHaveCount(0);

    // 2. Typing clears the inline error immediately
    await passInput.fill('LockedAccount!1');
    await expect(inlineAlert).toBeHidden();

    // 3. 423 Locked displays clean non-duplicated text, ZERO corner toast, ZERO vertical scroll overflow on 720p
    await root.locator('button[type="submit"]').click();
    await expect(inlineAlert).toBeVisible();
    await expect(inlineAlert).toHaveText('Tài khoản tạm thời bị khóa do nhập sai nhiều lần. Vui lòng thử lại sau.');
    await page.waitForTimeout(250);
    await expect(page.locator('.Toastify__toast')).toHaveCount(0);

    const overflow = await card.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(overflow).toBeLessThanOrEqual(2);

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'soft-login-423-noscroll.png') });
    }
  });
});
