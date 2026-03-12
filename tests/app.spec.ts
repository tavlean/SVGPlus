import { expect, test } from '@playwright/test';

test('renders the milestone-two import shell', async ({ page }) => {
	await page.goto('/');

	await expect(
		page.getByRole('heading', { level: 1, name: 'SVGPlus import and sanitization' })
	).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Source' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Preview' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Selection and output' })).toBeVisible();
});

test('imports an SVG file and renders the sanitized preview', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'shape.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 120 80"><script>alert(1)</script><rect width="40" height="24" x="12" y="10" fill="tomato" /></svg>'
		)
	});

	const previewImage = page.locator('.preview-image');
	await expect(previewImage).toBeVisible();
	await expect(previewImage).toHaveAttribute('src', /data:image\/svg\+xml/);
	await expect(previewImage).not.toHaveAttribute('src', /script/i);
	await expect(page.getByText('Removed risky elements from the preview: script.')).toBeVisible();
	await expect(page.getByLabel('SVG source')).toHaveValue(/<svg/);
});
