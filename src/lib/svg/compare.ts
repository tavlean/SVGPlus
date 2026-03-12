import type { TransformDraftLike } from './output';
import type { NodeMetric, SessionWarning } from './types';

export interface MetricComparison {
	label: string;
	authored: string;
	current: string;
	delta: string | null;
	changed: boolean;
}

export interface TransformOperationSummary {
	label: string;
	value: string;
	detail: string;
}

export interface BakeReadinessSummary {
	status: 'idle' | 'ready' | 'blocked';
	label: string;
	detail: string;
}

function parseComparableNumber(value: string) {
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : null;
}

export function compareNodeMetrics(
	authoredMetrics: NodeMetric[],
	currentMetrics: NodeMetric[]
): MetricComparison[] {
	const currentByLabel = new Map(currentMetrics.map((metric) => [metric.label, metric.value]));

	return authoredMetrics.map((metric) => {
		const current = currentByLabel.get(metric.label) ?? 'n/a';
		const authoredNumeric = parseComparableNumber(metric.value);
		const currentNumeric = parseComparableNumber(current);
		const delta =
			authoredNumeric !== null && currentNumeric !== null
				? formatDelta(currentNumeric - authoredNumeric)
				: null;

		return {
			label: metric.label,
			authored: metric.value,
			current,
			delta,
			changed: metric.value !== current
		};
	});
}

export function summarizeTransformStack(draft: TransformDraftLike): TransformOperationSummary[] {
	const operations: TransformOperationSummary[] = [];

	if (draft.scaleX !== 1 || draft.scaleY !== 1) {
		operations.push({
			label: 'Scale',
			value: `${formatSignedValue(draft.scaleX)} x, ${formatSignedValue(draft.scaleY)} y`,
			detail: 'Applied around the selected node center before rotation.'
		});
	}

	if (draft.rotate !== 0) {
		operations.push({
			label: 'Rotate',
			value: `${formatSignedValue(draft.rotate)} deg`,
			detail: 'Applied around the selected node center after scaling.'
		});
	}

	if (draft.translateX !== 0 || draft.translateY !== 0) {
		operations.push({
			label: 'Translate',
			value: `${formatSignedValue(draft.translateX)} x, ${formatSignedValue(draft.translateY)} y`,
			detail: 'Applied in SVG world coordinates after local transforms.'
		});
	}

	if (operations.length > 0) {
		return operations;
	}

	return [
		{
			label: 'Identity',
			value: 'No active transform draft',
			detail: 'Preview and Output currently reflect the authored working geometry.'
		}
	];
}

export function summarizeBakeReadiness(params: {
	transformDirty: boolean;
	selectedLabel: string | null;
	warnings: SessionWarning[];
}): BakeReadinessSummary {
	if (!params.transformDirty) {
		return {
			status: 'idle',
			label: 'Idle',
			detail: 'No draft transform is active, so authored and generated geometry remain aligned.'
		};
	}

	if (!params.selectedLabel) {
		return {
			status: 'blocked',
			label: 'Selection required',
			detail: 'Choose a supported node before baking translate, rotate, or scale into Output.'
		};
	}

	if (params.warnings.length > 0) {
		return {
			status: 'blocked',
			label: 'Bake blocked',
			detail: params.warnings[0].message
		};
	}

	return {
		status: 'ready',
		label: 'Bake ready',
		detail: `Output can be generated safely for ${params.selectedLabel}.`
	};
}

function formatSignedValue(value: number) {
	if (value > 0) {
		return `+${trimNumber(value)}`;
	}

	return trimNumber(value);
}

function formatDelta(value: number) {
	if (value === 0) {
		return '0';
	}

	return formatSignedValue(value);
}

function trimNumber(value: number) {
	const rounded = Math.round(value * 100) / 100;
	return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '');
}
