import { toLinkHash } from '../core/link';
import { parseProjectText, ProjectError } from '../core/schema';
import type { Project } from '../core/types';
import { usePlanner } from '../state/store';

const MAX_FILE_BYTES = 2_000_000;

const fileName = (name: string) =>
  `${
    name
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '') || 'site'
  }.pixelreach.json`;

/** Opens a plan from a file. Says why when that fails, and then returns false. */
export async function openFile(file: File): Promise<boolean> {
  const { load, notify } = usePlanner.getState();
  try {
    if (file.size > MAX_FILE_BYTES) throw new ProjectError('This file is too large to be a plan.');
    load(parseProjectText(await file.text()));
    return true;
  } catch (error) {
    const text =
      error instanceof ProjectError ? error.message : 'This file could not be read. Try again.';
    notify({ tone: 'error', text });
    return false;
  }
}

export function saveFile(project: Project): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName(project.name);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyLink(project: Project): Promise<void> {
  const { notify } = usePlanner.getState();
  const link = `${location.origin}${location.pathname}${toLinkHash(project)}`;
  try {
    await navigator.clipboard.writeText(link);
    notify({ tone: 'info', text: 'Link copied. The whole plan is inside the link.' });
  } catch {
    notify({
      tone: 'info',
      text: 'Your browser blocked copying. Copy the link from this box.',
      link,
    });
  }
}
