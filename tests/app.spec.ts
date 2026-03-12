import { expect, test } from '@playwright/test';

test('renders the phase-five persistence shell', async ({ page }) => {
	await page.goto('/');

	await expect(
		page.getByRole('heading', { level: 1, name: 'SVGPlus session persistence' })
	).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Source' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Preview' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2, name: 'Selection and output' })).toBeVisible();
});

test('moves a selected rect with builder controls', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'drag.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 120 80"><rect width="40" height="24" x="12" y="10" fill="tomato" /></svg>'
		)
	});

	const rect = page.locator('[data-svgplus-node-id="rect-1"]');
	await rect.evaluate((node) => {
		node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
	});
	await expect(
		page.getByLabel('Application status').getByText('Rect 1', { exact: true })
	).toBeVisible();

	await page.getByRole('spinbutton', { name: 'Nudge step' }).fill('12');
	await page.getByRole('button', { name: 'Nudge right' }).click();
	await page.getByRole('spinbutton', { name: 'Nudge step' }).fill('8');
	await page.getByRole('button', { name: 'Nudge down' }).click();

	await expect(page.getByLabel('Generated SVG output')).toHaveValue(/x="24"/);
	await expect(page.getByLabel('Generated SVG output')).toHaveValue(/y="18"/);
	await expect(page.getByLabel('SVG source')).toHaveValue(/x="12"/);
	await expect(page.getByLabel('SVG source')).toHaveValue(/y="10"/);
});

test('normalizes output through the cleanup pass', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'cleanup.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 100.000 50.500"><g></g><polygon fill="red" stroke-width="2.5000" points="0,0   10,0 10,10"/></svg>'
		)
	});

	await page.getByRole('button', { name: 'Enable cleanup pass' }).click();

	const output = page.getByLabel('Generated SVG output');
	await expect(output).toHaveValue(/viewBox="0 0 100 50.5"/);
	await expect(output).toHaveValue(/points="0,0 10,0 10,10"/);
	await expect(output).toHaveValue(/stroke-width="2.5"/);
	await expect(output).not.toHaveValue(/<g><\/g>/);
	await expect(page.getByText('Removed 1 empty group wrapper.')).toBeVisible();
	await expect(
		page.getByText('Rounded numeric attributes to deterministic display precision.')
	).toBeVisible();
});

test('rotates a selected rect and keeps source unchanged until promotion', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'rect.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 120 80"><rect width="40" height="24" x="12" y="10" fill="tomato" /></svg>'
		)
	});

	const rect = page.locator('[data-svgplus-node-id="rect-1"]');
	await rect.evaluate((node) => {
		node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
	});

	await page.getByRole('button', { name: 'Rotate' }).click();
	await page.getByRole('spinbutton', { name: 'Rotate' }).fill('90');

	const source = page.getByLabel('SVG source');
	const output = page.getByLabel('Generated SVG output');

	await expect(source).toHaveValue(/<rect/);
	await expect(output).toHaveValue(/<polygon/);
	await expect(output).not.toHaveValue(/data-svgplus-node-id/);
	await expect(page.getByRole('button', { name: 'Promote output to source' })).toBeEnabled();
});

test('promotes generated output into source explicitly', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'line.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from('<svg viewBox="0 0 120 80"><line x1="10" y1="10" x2="40" y2="10" /></svg>')
	});

	const line = page.locator('[data-svgplus-node-id="line-1"]');
	await line.evaluate((node) => {
		node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
	});

	await page.getByRole('button', { name: 'Translate' }).click();
	await page.getByRole('spinbutton', { name: 'Translate X' }).fill('12');

	await page.getByRole('button', { name: 'Promote output to source' }).click();

	await expect(page.getByLabel('SVG source')).toHaveValue(/x1="22"/);
	await expect(page.getByLabel('SVG source')).not.toHaveValue(/data-svgplus-node-id/);
	await expect(
		page.getByLabel('Application status').getByText('Promoted', { exact: true })
	).toBeVisible();
});

test('blocks path baking with an explicit warning', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'path.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from('<svg viewBox="0 0 120 80"><path d="M10 10 L90 10 L50 60 Z" /></svg>')
	});

	const previewPath = page.locator('[data-svgplus-node-id="path-1"]');
	await previewPath.evaluate((node) => {
		node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
	});

	await page.getByRole('button', { name: 'Rotate' }).click();
	await page.getByRole('spinbutton', { name: 'Rotate' }).fill('20');

	const transformPanel = page.getByRole('region', { name: 'Transform draft' });
	await expect(
		transformPanel.getByText(
			'Path nodes remain inspect-only in phase one, so transform baking is disabled.'
		)
	).toBeVisible();
	await expect(page.getByRole('button', { name: 'Promote output to source' })).toBeDisabled();
});

test('cycles supported nodes from the keyboard', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'nodes.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 120 80"><rect width="20" height="12" x="10" y="10" /><circle cx="70" cy="30" r="10" /></svg>'
		)
	});

	await page.keyboard.press('ArrowRight');
	await expect(
		page.getByLabel('Application status').getByText('Rect 1', { exact: true })
	).toBeVisible();

	await page.keyboard.press('ArrowRight');
	await expect(
		page.getByLabel('Application status').getByText('Circle 1', { exact: true })
	).toBeVisible();

	await page.keyboard.press('Escape');
	await expect(
		page.getByLabel('Application status').getByText('None', { exact: true })
	).toBeVisible();
});

test('imports malicious svg safely and reports sanitization', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'unsafe.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 120 80"><script>alert(1)</script><rect width="20" height="12" x="10" y="10" /></svg>'
		)
	});

	await expect(page.locator('[data-svgplus-node-id="rect-1"]')).toBeVisible();
	await expect(page.getByText('Removed risky elements from the preview: script.')).toBeVisible();
	await expect(page.getByLabel('SVG source')).toHaveValue(/<script>alert\(1\)<\/script>/);
	await expect(page.getByLabel('Generated SVG output')).not.toHaveValue(/script/i);
});

test('shows authored versus transformed metrics in the comparison panel', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'compare.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 120 80"><rect width="40" height="24" x="12" y="10" fill="tomato" /></svg>'
		)
	});

	const rect = page.locator('[data-svgplus-node-id="rect-1"]');
	await rect.evaluate((node) => {
		node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
	});

	await page.getByRole('spinbutton', { name: 'Translate X' }).fill('12');

	const comparison = page.getByRole('region', { name: 'Coordinate comparison' });
	await expect(comparison.getByRole('heading', { name: 'Authored' })).toBeVisible();
	await expect(comparison.getByRole('heading', { name: 'Current preview' })).toBeVisible();
	await expect(comparison.getByRole('heading', { name: 'Delta' })).toBeVisible();
	await expect(comparison.getByText(/^x: 12$/)).toBeVisible();
	await expect(comparison.getByText(/^x: 24$/)).toBeVisible();
	await expect(comparison.getByText(/^x: \+12$/)).toBeVisible();
	const transformPanel = page.getByRole('region', { name: 'Transform draft' });
	await expect(transformPanel.locator('.readiness-panel strong')).toHaveText('Bake ready');
	await expect(transformPanel.locator('.stack-list')).toContainText('+12 x, 0 y');
});

test('restores the saved session after a reload', async ({ page }) => {
	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'persist.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 120 80"><rect width="40" height="24" x="12" y="10" fill="tomato" /></svg>'
		)
	});

	const rect = page.locator('[data-svgplus-node-id="rect-1"]');
	await rect.evaluate((node) => {
		node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
	});

	await page.getByRole('spinbutton', { name: 'Nudge step' }).fill('12');
	await page.getByRole('button', { name: 'Nudge right' }).click();
	await page.getByRole('button', { name: 'Enable cleanup pass' }).click();

	await expect(page.getByLabel('Generated SVG output')).toHaveValue(/x="24"/);
	await expect(page.getByRole('region', { name: 'Cleanup pass' })).toContainText(
		'Normalization on'
	);

	await page.reload();
	await page.waitForLoadState('networkidle');

	await expect(
		page.getByLabel('Application status').getByText('Rect 1', { exact: true })
	).toBeVisible();
	await expect(page.getByLabel('Generated SVG output')).toHaveValue(/x="24"/);
	await expect(page.getByLabel('SVG source')).toHaveValue(/x="12"/);
	await expect(page.getByRole('region', { name: 'Cleanup pass' })).toContainText(
		'Normalization on'
	);
});

test('downloads generated output when the save picker is unavailable', async ({ page }) => {
	await page.addInitScript(() => {
		// @ts-expect-error test-only override
		delete window.showSaveFilePicker;
	});

	await page.goto('/');
	await page.waitForLoadState('networkidle');

	await page.locator('input[type="file"]').setInputFiles({
		name: 'export.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg viewBox="0 0 120 80"><rect width="40" height="24" x="12" y="10" fill="tomato" /></svg>'
		)
	});

	const downloadPromise = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Save output' }).click();
	const download = await downloadPromise;

	expect(download.suggestedFilename()).toBe('export-output.svg');
});
