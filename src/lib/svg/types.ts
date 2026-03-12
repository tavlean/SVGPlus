export type WarningLevel = 'info' | 'warning' | 'error';

export type ImportMethod = 'idle' | 'paste' | 'drop' | 'file';

export interface SessionWarning {
	code: string;
	level: WarningLevel;
	message: string;
}
