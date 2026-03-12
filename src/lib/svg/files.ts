type FileWindow = Window & typeof globalThis;

export async function saveSvgFile(params: {
	contents: string;
	suggestedName: string;
	domWindow: FileWindow;
}) {
	if ('showSaveFilePicker' in params.domWindow) {
		const picker = params.domWindow.showSaveFilePicker as unknown as (options: {
			suggestedName: string;
			types: Array<{ description: string; accept: Record<string, string[]> }>;
		}) => Promise<{
			createWritable: () => Promise<{
				write: (contents: string) => Promise<void>;
				close: () => Promise<void>;
			}>;
		}>;
		const handle = await picker({
			suggestedName: params.suggestedName,
			types: [
				{
					description: 'SVG file',
					accept: {
						'image/svg+xml': ['.svg']
					}
				}
			]
		});
		const writable = await handle.createWritable();
		await writable.write(params.contents);
		await writable.close();
		return 'picker';
	}

	const blob = new params.domWindow.Blob([params.contents], { type: 'image/svg+xml' });
	const href = params.domWindow.URL.createObjectURL(blob);
	const anchor = params.domWindow.document.createElement('a');
	anchor.href = href;
	anchor.download = params.suggestedName;
	anchor.click();
	params.domWindow.setTimeout(() => params.domWindow.URL.revokeObjectURL(href), 0);
	return 'download';
}
