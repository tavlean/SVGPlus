import { expect, test } from '@playwright/test';

test('renders the SVGPlus shell', async ({ page }) => {
	await page.goto('/');

	await expect(
		page.getByRole('heading', { level: 1, name: 'SVGPlus debugger shell' })
	).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Source' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Preview' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Selection and output' })).toBeVisible();
});
