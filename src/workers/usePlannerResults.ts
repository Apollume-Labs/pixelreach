import { useEffect, useRef, useState } from 'react';
import type { Coverage } from '../core/coverage';
import type { Suggestion } from '../core/suggest';
import type { Project } from '../core/types';
import { LatestQueue } from './latest';
import type { Request } from './protocol';

type Job<K extends Request['kind']> = Omit<Extract<Request, { kind: K }>, 'id'>;

const createWorker = () =>
  new Worker(new URL('./planner.worker.ts', import.meta.url), { type: 'module' });

const SUGGEST_DELAY = 300;

export interface PlannerResults {
  /** The newest finished coverage, with the project that it belongs to. */
  coverage: { project: Project; value: Coverage } | null;
  /** Null while they are being worked out. */
  suggestions: Suggestion[] | null;
  failed: boolean;
}

/** Runs the heavy calculations away from the page, so that dragging stays smooth. */
export function usePlannerResults(project: Project, cameraId: string | null): PlannerResults {
  const [coverage, setCoverage] = useState<PlannerResults['coverage']>(null);
  const [answer, setAnswer] = useState<{ project: Project; list: Suggestion[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const queues = useRef<{
    coverage: LatestQueue<Job<'coverage'>, Coverage>;
    suggest: LatestQueue<Job<'suggest'>, Suggestion[]>;
  } | null>(null);

  useEffect(() => {
    const fail = (message: string) => {
      console.error('The calculation stopped:', message);
      setFailed(true);
    };
    const created = {
      coverage: new LatestQueue<Job<'coverage'>, Coverage>(
        createWorker(),
        (value, input) => setCoverage({ project: input.project, value }),
        fail,
      ),
      suggest: new LatestQueue<Job<'suggest'>, Suggestion[]>(
        createWorker(),
        (list, input) => setAnswer({ project: input.project, list }),
        fail,
      ),
    };
    queues.current = created;
    return () => {
      created.coverage.close();
      created.suggest.close();
      queues.current = null;
    };
  }, []);

  useEffect(() => {
    queues.current?.coverage.push({ kind: 'coverage', project });
  }, [project]);

  useEffect(() => {
    const timer = setTimeout(() => {
      queues.current?.suggest.push({ kind: 'suggest', project, cameraId });
    }, SUGGEST_DELAY);
    return () => clearTimeout(timer);
  }, [project, cameraId]);

  return { coverage, suggestions: answer?.project === project ? answer.list : null, failed };
}
