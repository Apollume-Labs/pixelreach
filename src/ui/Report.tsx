import type { Coverage } from '../core/coverage';
import { TARGET_NAMES } from '../core/targets';
import type { Project } from '../core/types';
import { headline, percent, shutter, trim } from './wording';

interface Props {
  project: Project;
  coverage: Coverage | null;
  picture: string | null;
}

/** Shown on paper only. */
export function Report({ project, coverage, picture }: Props) {
  const { model, rules, target, site } = project;
  return (
    <article className="report" aria-hidden="true">
      <h1>{project.name}</h1>
      <p className="report-finding">{headline(project, coverage)}</p>
      {picture && <img src={picture} alt="" />}
      {coverage && (
        <p>
          Large enough: {percent(coverage.good)}. Small, often missed: {percent(coverage.small)}.
          The site is {trim(site.width)} × {trim(site.depth)} m.
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>Camera</th>
            <th>Position</th>
            <th>Height</th>
            <th>Direction, tilt</th>
            <th>Lens</th>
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
              <td>
                {trim(c.pan)}°, {trim(c.tilt)}° down
              </td>
              <td>{trim(c.fov)}°</td>
              <td>
                {c.pixelsWide} × {c.pixelsHigh}
              </td>
              <td>{shutter(c.exposure)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>What was assumed</h2>
      <ul>
        <li>
          Target: {TARGET_NAMES[target.kind].one}, {trim(target.length, 2)} ×{' '}
          {trim(target.width, 2)} × {trim(target.height, 2)} m.
        </li>
        <li>
          Model input {model.input} px,{' '}
          {model.tilesX * model.tilesY > 1
            ? `${model.tilesX} × ${model.tilesY} tiles and the whole frame`
            : 'whole frame, no tiles'}
          .
        </li>
        <li>
          Large enough means at least {trim(rules.minPixels)} px at the model input, with{' '}
          {percent(rules.minShare)} of the target in view.
        </li>
        <li>
          Flat ground and a lens without distortion. Light, weather and the accuracy of the model
          are not part of this estimate. Test with real pictures before you buy.
        </li>
      </ul>
    </article>
  );
}
