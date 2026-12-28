import type { Coverage } from '../core/coverage';
import type { Suggestion } from '../core/suggest';
import type { Project } from '../core/types';

export type Request =
  | { kind: 'coverage'; id: number; project: Project }
  | { kind: 'suggest'; id: number; project: Project; cameraId: string | null };

export type Reply =
  | { kind: 'coverage'; id: number; result: Coverage }
  | { kind: 'suggest'; id: number; result: Suggestion[] };
