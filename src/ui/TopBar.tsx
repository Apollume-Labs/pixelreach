import { type ChangeEvent, useRef } from 'react';
import { toLinkHash } from '../core/link';
import { parseProjectText, ProjectError } from '../core/schema';
import { emptyScene, SCENES } from '../scenes';
import { usePlanner } from '../state/store';

const MAX_FILE_BYTES = 2_000_000;

const fileName = (name: string) =>
  `${
    name
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '') || 'site'
  }.pixelreach.json`;

export function TopBar({ onPrint }: { onPrint: () => void }) {
  const project = usePlanner((s) => s.project);
  const load = usePlanner((s) => s.load);
  const edit = usePlanner((s) => s.edit);
  const notify = usePlanner((s) => s.notify);
  const picker = useRef<HTMLInputElement>(null);

  const open = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > MAX_FILE_BYTES)
        throw new ProjectError('This file is too large to be a plan.');
      load(parseProjectText(await file.text()));
    } catch (error) {
      const text =
        error instanceof ProjectError ? error.message : 'This file could not be read. Try again.';
      notify({ tone: 'error', text });
    }
  };

  const save = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName(project.name);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copyLink = async () => {
    const link = `${location.origin}${location.pathname}${toLinkHash(project)}`;
    try {
      await navigator.clipboard.writeText(link);
      notify({ tone: 'info', text: 'Link copied. The whole plan is inside the link.' });
    } catch {
      history.replaceState(null, '', link);
      notify({
        tone: 'info',
        text: 'Your browser blocked copying. Copy the address from the address bar instead.',
      });
    }
  };

  const example = (value: string) => {
    const found = value === 'empty' ? emptyScene() : SCENES.find((s) => s.name === value);
    if (found) load(found);
  };

  return (
    <header className="top-bar">
      <p className="brand">Pixelreach</p>
      <input
        className="project-name"
        aria-label="Name of this plan"
        maxLength={80}
        key={project.name}
        defaultValue={project.name}
        onBlur={(event) => {
          const name = event.target.value.trim();
          if (name && name !== project.name) edit((p) => ({ ...p, name }));
          else event.target.value = project.name;
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
      />
      <div className="actions">
        <select
          aria-label="Start from an example"
          value=""
          onChange={(e) => example(e.target.value)}
        >
          <option value="" disabled>
            Examples
          </option>
          {SCENES.map((scene) => (
            <option key={scene.name}>{scene.name}</option>
          ))}
          <option value="empty">Empty site</option>
        </select>
        <button type="button" onClick={() => picker.current?.click()}>
          Open
        </button>
        <input
          ref={picker}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Open a plan"
          onChange={(event) => void open(event)}
        />
        <button type="button" onClick={save}>
          Save
        </button>
        <button type="button" onClick={() => void copyLink()}>
          Copy link
        </button>
        <button type="button" className="primary" onClick={onPrint}>
          Print report
        </button>
      </div>
    </header>
  );
}
