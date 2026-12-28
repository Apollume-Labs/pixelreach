import type { Coverage } from '../core/coverage';
import type { CameraMeasurement } from '../core/measure';
import type { Suggestion } from '../core/suggest';
import { TARGET_NAMES } from '../core/targets';
import type { Project } from '../core/types';
import type { ReportPictures } from '../view/reportPictures';
import { Logo } from './Logo';
import {
  changeLabel,
  findingOf,
  legendShares,
  percent,
  shutter,
  trim,
  workloadShort,
} from './wording';

export interface ReportProps {
  project: Project;
  coverage: Coverage;
  suggestions: Suggestion[];
  found: CameraMeasurement | null;
  pictures: ReportPictures;
}

/** Shown on paper only. */
export function Report({ project, coverage, suggestions, found, pictures }: ReportProps) {
  const { model, rules, target, site } = project;
  const { share, meaning } = findingOf(project, coverage);
  const shares = legendShares(coverage);
  const { one } = TARGET_NAMES[target.kind];
  const tiles = model.tilesX * model.tilesY;
  return (
    <article className="report" aria-hidden="true">
      <header>
        <Logo />
        <h1>
          {project.name}, {trim(site.width)} × {trim(site.depth)} m
        </h1>
      </header>
      <p className="report-finding">
        {share !== null && <span className="share">{share}</span>}
        <span className="meaning">{meaning}</span>
      </p>
      <figure>
        {pictures.site && <img className="report-site" src={pictures.site} alt="" />}
        <ul className="key">
          <li className="good">
            Large enough <b>{shares.good}</b>
          </li>
          <li className="small">
            Small, often missed <b>{shares.small}</b>
          </li>
          <li className="unseen">
            Too small or hidden <b>{shares.unseen}</b>
          </li>
        </ul>
      </figure>
      <div className="report-row">
        {found && pictures.pair && (
          <div className="report-pair">
            <img src={pictures.pair.recorded} alt="" />
            <img className="received" src={pictures.pair.received} alt="" />
            <p>
              {found.camera.name} records <b>{Math.round(found.cameraPixels)} px</b>
            </p>
            <p>
              Model gets <b>{Math.floor(found.modelPixels)} px</b>
            </p>
          </div>
        )}
        {suggestions.length > 0 && (
          <section>
            <h2>What helps</h2>
            <table>
              <thead>
                <tr>
                  <th>One change</th>
                  <th>Seen well</th>
                  <th>Work for the model</th>
                </tr>
              </thead>
              <tbody>
                {suggestions.map((s) => (
                  <tr key={s.change.kind}>
                    <td>{changeLabel(s.change, project)}</td>
                    <td>{percent(s.good)}</td>
                    <td>{workloadShort(s.workload)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
      {project.cameras.length > 0 && (
        <section>
          <h2>Cameras</h2>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Position</th>
                <th>Height</th>
                <th>Direction</th>
                <th>Tilt</th>
                <th>Field of view</th>
                <th>Resolution</th>
                <th>Shutter</th>
              </tr>
            </thead>
            <tbody>
              {project.cameras.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>
                    {trim(c.x)} × {trim(c.y)} m
                  </td>
                  <td>{trim(c.height)} m</td>
                  <td>{trim(c.pan)}°</td>
                  <td>{trim(c.tilt)}° down</td>
                  <td>{trim(c.fov)}°</td>
                  <td>
                    {c.pixelsWide} × {c.pixelsHigh}
                  </td>
                  <td>{shutter(c.exposure)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <p className="report-assumed">
        Counted as seen well: a {one} of {trim(target.length, 2)} × {trim(target.width, 2)} ×{' '}
        {trim(target.height, 2)} m, at least {trim(rules.minPixels)} px at a model input of{' '}
        {model.input} px
        {tiles > 1 && ` with ${model.tilesX} × ${model.tilesY} tiles and the whole frame`}, with{' '}
        {percent(rules.minShare)} in view. The ground is flat and the lens has no distortion. Light,
        weather and the accuracy of the model are not part of this estimate. Test with real pictures
        before you buy.
      </p>
    </article>
  );
}
