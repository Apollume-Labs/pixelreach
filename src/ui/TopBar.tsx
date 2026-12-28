import { emptyScene, SCENES } from '../scenes';
import type { Project } from '../core/types';
import { usePlanner } from '../state/store';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { Menu } from './Menu';
import { OpenPlan } from './OpenPlan';
import { copyLink, saveFile } from './planFiles';
import { trim } from './wording';

function PlanName() {
  const project = usePlanner((s) => s.project);
  const edit = usePlanner((s) => s.edit);
  return (
    <label className="text">
      <span>Name of this plan</span>
      <input
        type="text"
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
    </label>
  );
}

/** The plan's name with its size, and other plans to change to. */
function PlanMenu({ onPrint }: { onPrint: () => void }) {
  const project = usePlanner((s) => s.project);
  const canRedo = usePlanner((s) => s.future.length > 0 && !s.trial);
  const { load, redo } = usePlanner.getState();
  const { width, depth } = project.site;
  return (
    <Menu
      className="plan-menu"
      label={
        <>
          <span className="plan-name">{project.name}</span>
          <span className="plan-size">
            {trim(width)} × {trim(depth)} m
          </span>
          <Icon name="down" />
        </>
      }
    >
      {(close) => {
        const start = (plan: Project) => {
          load(plan);
          close();
        };
        const then = (action: () => void) => () => {
          close();
          action();
        };
        return (
          <>
            <PlanName />
            <div className="menu-list narrow-only">
              <button type="button" onClick={redo} disabled={!canRedo}>
                Redo
              </button>
              <OpenPlan onOpen={close}>Open</OpenPlan>
              <button type="button" onClick={then(() => saveFile(project))}>
                Save
              </button>
              <button type="button" onClick={then(() => void copyLink(project))}>
                Copy link
              </button>
              <button type="button" onClick={then(onPrint)}>
                Print report
              </button>
            </div>
            <div className="menu-list" role="group" aria-label="Start from">
              <p aria-hidden="true">Start from</p>
              {SCENES.map((scene) => (
                <button key={scene.name} type="button" onClick={() => start(scene)}>
                  {scene.name}
                </button>
              ))}
              <button type="button" onClick={() => start(emptyScene())}>
                Empty site
              </button>
            </div>
          </>
        );
      }}
    </Menu>
  );
}

export function TopBar({ onPrint }: { onPrint: () => void }) {
  const project = usePlanner((s) => s.project);
  const canUndo = usePlanner((s) => s.past.length > 0 || s.trial !== null);
  const canRedo = usePlanner((s) => s.future.length > 0 && !s.trial);
  const { undo, redo } = usePlanner.getState();
  return (
    <header className="top-bar">
      <a className="home" href="#" title="Start page">
        <Logo />
      </a>
      <PlanMenu onPrint={onPrint} />
      <div className="actions">
        <button
          type="button"
          className="quiet"
          aria-label="Undo"
          title="Undo"
          onClick={undo}
          disabled={!canUndo}
        >
          <Icon name="undo" />
        </button>
        <button
          type="button"
          className="quiet wide-only"
          aria-label="Redo"
          title="Redo"
          onClick={redo}
          disabled={!canRedo}
        >
          <Icon name="redo" />
        </button>
        <div className="wide-only">
          <OpenPlan>Open</OpenPlan>
          <button type="button" onClick={() => saveFile(project)}>
            Save
          </button>
          <button type="button" onClick={() => void copyLink(project)}>
            Copy link
          </button>
          <button type="button" className="primary" onClick={onPrint}>
            Print report
          </button>
        </div>
      </div>
    </header>
  );
}
