import type { Project } from '../core/types';
import { emptyScene, SCENES } from '../scenes';
import { openPlanner } from '../state/screen';
import { usePlanner } from '../state/store';
import { EXAMPLES, SHRINK } from './examples';
import received from './images/person-received.png';
import recorded from './images/person-recorded.webp';
import { Logo } from './Logo';
import { Notices } from './Notices';
import { OpenPlan } from './OpenPlan';

const REPOSITORY = 'https://github.com/Apollume-Labs/pixelreach';

function start(plan: Project): void {
  usePlanner.getState().load(plan);
  openPlanner();
}

/** What the tool shows, and ways into the planner. */
export function StartPage() {
  const own = usePlanner((s) => (s.started ? s.project.name : null));
  return (
    <div className="start">
      <header>
        <Logo />
        <nav aria-label="More about Pixelreach">
          <a href={`${REPOSITORY}/blob/main/docs/how-it-counts.md`}>How it counts</a>
          <a href={REPOSITORY}>GitHub</a>
        </nav>
      </header>
      <Notices />
      <main>
        <section className="intro">
          <div className="intro-text">
            <h1>See what your AI model gets from a camera</h1>
            <p>
              Models shrink every picture before they look at it. People far away can become too
              small to find. Plan your cameras here and see where that happens, before you buy or
              mount anything.
            </p>
            <div className="intro-actions">
              {own && (
                <button type="button" className="primary" onClick={openPlanner}>
                  <span className="cut">Continue with {own}</span>
                </button>
              )}
              <button
                type="button"
                className={own ? undefined : 'primary'}
                onClick={() => start(SCENES[0]!)}
              >
                Try the loading yard
              </button>
              <button type="button" onClick={() => start(emptyScene())}>
                Empty site
              </button>
              <OpenPlan>Open a plan</OpenPlan>
            </div>
          </div>
          <figure className="shrink">
            <div>
              <img
                src={recorded}
                width={484}
                height={302}
                alt="A person in an orange vest, sharp, as the camera records them"
              />
              <svg viewBox="0 0 111 302" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0 0 111 252V302H0Z" />
              </svg>
              <img
                className="received"
                src={received}
                width={81}
                height={50}
                alt="The same person as the model gets them: very small and coarse"
              />
            </div>
            <figcaption>
              <span>
                <b>{SHRINK.recorded} px</b> A 4K camera records this person
              </span>
              <span>
                <b>{SHRINK.received} px</b> The model gets this
              </span>
            </figcaption>
          </figure>
        </section>
        <section className="examples">
          <h2>Open an example</h2>
          <p>The number is the part of the site that the model sees well.</p>
          <ul>
            {EXAMPLES.map(({ plan, picture, about, seenWell }) => (
              <li key={plan.name}>
                <button type="button" onClick={() => start(plan)}>
                  <img src={picture} width={800} height={573} alt="" />
                  <span className="example-name">{plan.name}</span>
                  <span className="muted">{about}</span>
                  <span className="example-share">{seenWell}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer>
        <p>
          Free and open source under the MIT licence. Created by{' '}
          <a href="https://github.com/zakarm">Zakariae Mrabet</a> at{' '}
          <a href="https://apollume.com">Apollume</a>.
        </p>
        <p>Nothing you draw leaves your computer.</p>
      </footer>
    </div>
  );
}
