import { computeCoverage } from '../core/coverage';
import { suggest } from '../core/suggest';
import type { Reply, Request } from './protocol';

addEventListener('message', ({ data }: MessageEvent<Request>) => {
  const reply: Reply =
    data.kind === 'coverage'
      ? { kind: 'coverage', id: data.id, result: computeCoverage(data.project) }
      : { kind: 'suggest', id: data.id, result: suggest(data.project, data.cameraId) };
  postMessage(reply);
});
