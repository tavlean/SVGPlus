import createDOMPurify from 'dompurify';

import type { SessionWarning } from './types';

type SanitizerWindow = Window & typeof globalThis;

export interface SanitizedSvgResult {
	rawSource: string;
	sanitizedSource: string;
	warnings: SessionWarning[];
}

const RISKY_TAG_PATTERN = /<(script|foreignObject|iframe|object|embed)\b/gi;
const EVENT_HANDLER_PATTERN = /\son[a-z-]+\s*=/i;
const SCRIPT_URL_PATTERN = /\b(?:href|xlink:href)\s*=\s*(['"])\s*(?:javascript:|data:text\/html)/i;

function warning(code: string, level: SessionWarning['level'], message: string): SessionWarning {
	return { code, level, message };
}

function listDistinctMatches(pattern: RegExp, source: string): string[] {
	return [...source.matchAll(pattern)]
		.map((match) => match[1]?.toLowerCase() ?? '')
		.filter(Boolean);
}

export function sanitizeSvgSource(
	rawSource: string,
	domWindow: SanitizerWindow
): SanitizedSvgResult {
	const source = rawSource.trim();

	if (!source) {
		return {
			rawSource,
			sanitizedSource: '',
			warnings: [
				warning(
					'IMPORT_EMPTY',
					'warning',
					'Paste, drop, or choose an SVG file to populate the preview.'
				)
			]
		};
	}

	const parser = new domWindow.DOMParser();
	const parsed = parser.parseFromString(source, 'image/svg+xml');
	const parseError = parsed.querySelector('parsererror');

	if (parseError || parsed.documentElement.localName !== 'svg') {
		return {
			rawSource,
			sanitizedSource: '',
			warnings: [
				warning(
					'IMPORT_INVALID_SVG',
					'error',
					'Imported content must be valid SVG markup with a single <svg> root element.'
				)
			]
		};
	}

	const warnings: SessionWarning[] = [];
	const riskyTags = listDistinctMatches(RISKY_TAG_PATTERN, source);

	if (riskyTags.length > 0) {
		warnings.push(
			warning(
				'SANITIZE_ACTIVE_CONTENT',
				'warning',
				`Removed risky elements from the preview: ${riskyTags.join(', ')}.`
			)
		);
	}

	if (EVENT_HANDLER_PATTERN.test(source)) {
		warnings.push(
			warning(
				'SANITIZE_EVENT_HANDLERS',
				'warning',
				'Removed inline event handlers so untrusted SVG cannot execute script in the preview.'
			)
		);
	}

	if (SCRIPT_URL_PATTERN.test(source)) {
		warnings.push(
			warning(
				'SANITIZE_SCRIPT_URLS',
				'warning',
				'Removed scriptable URL references from the imported SVG before rendering.'
			)
		);
	}

	const purify = createDOMPurify(domWindow);
	const sanitized = purify.sanitize(source, {
		USE_PROFILES: { svg: true, svgFilters: true, html: false },
		FORBID_TAGS: ['foreignObject', 'iframe', 'object', 'embed'],
		RETURN_TRUSTED_TYPE: false
	});

	const sanitizedDocument = parser.parseFromString(sanitized, 'image/svg+xml');
	const sanitizedRoot = sanitizedDocument.documentElement;
	const sanitizedError = sanitizedDocument.querySelector('parsererror');

	if (sanitizedError || sanitizedRoot.localName !== 'svg') {
		return {
			rawSource,
			sanitizedSource: '',
			warnings: [
				warning(
					'SANITIZE_FAILED',
					'error',
					'The SVG could not be sanitized into a safe preview. Source was preserved, but preview is disabled.'
				)
			]
		};
	}

	const serializer = new domWindow.XMLSerializer();
	const sanitizedSource = serializer.serializeToString(sanitizedRoot);

	if (sanitizedSource !== source && warnings.length === 0) {
		warnings.push(
			warning(
				'SANITIZE_NORMALIZED',
				'info',
				'Preview markup was normalized during sanitization before rendering.'
			)
		);
	}

	if (warnings.length === 0) {
		warnings.push(
			warning(
				'SANITIZE_OK',
				'info',
				'SVG passed sanitization without requiring any safety-related removals.'
			)
		);
	}

	return {
		rawSource,
		sanitizedSource,
		warnings
	};
}
