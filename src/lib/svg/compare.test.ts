import { expect, test } from 'vitest';

import { compareNodeMetrics, summarizeBakeReadiness, summarizeTransformStack } from './compare';

test('compareNodeMetrics reports numeric deltas for comparable values', () => {
	expect(
		compareNodeMetrics(
			[
				{ label: 'x', value: '12' },
				{ label: 'width', value: '40' },
				{ label: 'bbox', value: '12,10 40x24' }
			],
			[
				{ label: 'x', value: '24' },
				{ label: 'width', value: '40' },
				{ label: 'bbox', value: '24,10 40x24' }
			]
		)
	).toEqual([
		{ label: 'x', authored: '12', current: '24', delta: '+12', changed: true },
		{ label: 'width', authored: '40', current: '40', delta: '0', changed: false },
		{
			label: 'bbox',
			authored: '12,10 40x24',
			current: '24,10 40x24',
			delta: null,
			changed: true
		}
	]);
});

test('summarizeTransformStack returns ordered transform operations', () => {
	expect(
		summarizeTransformStack({
			mode: 'rotate',
			translateX: 12,
			translateY: -4,
			rotate: 30,
			scaleX: 1.5,
			scaleY: 0.75
		})
	).toEqual([
		{
			label: 'Scale',
			value: '+1.5 x, +0.75 y',
			detail: 'Applied around the selected node center before rotation.'
		},
		{
			label: 'Rotate',
			value: '+30 deg',
			detail: 'Applied around the selected node center after scaling.'
		},
		{
			label: 'Translate',
			value: '+12 x, -4 y',
			detail: 'Applied in SVG world coordinates after local transforms.'
		}
	]);
});

test('summarizeBakeReadiness prefers actionable blocked reasons', () => {
	expect(
		summarizeBakeReadiness({
			transformDirty: true,
			selectedLabel: 'Path 1',
			warnings: [
				{
					code: 'OUTPUT_UNSUPPORTED_PATH',
					level: 'warning',
					message: 'Path nodes remain inspect-only in phase one, so transform baking is disabled.'
				}
			]
		})
	).toEqual({
		status: 'blocked',
		label: 'Bake blocked',
		detail: 'Path nodes remain inspect-only in phase one, so transform baking is disabled.'
	});
});
