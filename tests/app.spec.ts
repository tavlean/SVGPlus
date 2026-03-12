import { expect, test } from '@playwright/test';

test('renders the milestone-four overlay shell', async ({ page }) => {
	await page.goto('/');

	await expect(
		page.getByRole('heading', { level: 1, name: 'SVGPlus geometry overlays' })
	).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Source' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Preview' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Selection and output' })).toBeVisible();
});

test('imports a polygon and renders indexed point overlays', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'polygon.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 120 80"><polygon points="10,10 80,10 45,60" fill="none" stroke="tomato" stroke-width="2" /></svg>'
		)
	});

	const previewRect = page.locator('[data-svgplus-node-id="polygon-1"]');
	await expect(page.locator('.preview-art svg')).toBeVisible();
	await expect(previewRect).toBeVisible();

	await previewRect.evaluate((node) => {
		node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
	});

	const inspector = page.getByRole('region', { name: 'Selection and output' });
	await expect(inspector.getByText('Polygon 1')).toBeVisible();
	await expect(inspector.getByText('segments: 3')).toBeVisible();
	await expect(page.locator('.svgplus-overlay [data-overlay-kind="point-label"]')).toHaveCount(3);
	await expect(page.locator('.svgplus-overlay [data-overlay-kind="edge-label"]')).toHaveCount(3);
});

test('imports a path and keeps the preview overlay disabled', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'path.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from('<svg viewBox="0 0 120 80"><path d="M10 10 L90 10 L50 60 Z" /></svg>')
	});

	const previewPath = page.locator('[data-svgplus-node-id="path-1"]');
	await expect(previewPath).toBeVisible();

	await previewPath.evaluate((node) => {
		node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
	});

	const inspector = page.getByRole('region', { name: 'Selection and output' });
	await expect(inspector.getByText('Path 1')).toBeVisible();
	await expect(inspector.getByText('overlay: inspect-only')).toBeVisible();
	await expect(inspector.getByText('Path inspection is read-only in phase one.')).toBeVisible();
	await expect(page.locator('.svgplus-overlay')).toHaveCount(0);
});
