import { expect, test } from '@playwright/test';

test('renders the milestone-three inspection shell', async ({ page }) => {
	await page.goto('/');

	await expect(
		page.getByRole('heading', { level: 1, name: 'SVGPlus preview selection and inspection' })
	).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Source' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Preview' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Selection and output' })).toBeVisible();
});

test('imports an SVG file and selects a preview node', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'shape.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 120 80"><rect width="40" height="24" x="12" y="10" fill="tomato" /></svg>'
		)
	});

	const previewRect = page.locator('[data-svgplus-node-id="rect-1"]');
	await expect(page.locator('.preview-art svg')).toBeVisible();
	await expect(previewRect).toBeVisible();

	await previewRect.click();

	const inspector = page.getByRole('region', { name: 'Selection and output' });
	await expect(inspector.getByText('Rect 1')).toBeVisible();
	await expect(inspector.getByText('width: 40')).toBeVisible();
	await expect(inspector.getByText('height: 24')).toBeVisible();
});
