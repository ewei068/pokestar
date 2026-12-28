import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BattleGrid } from '@web/battles/BattleGrid';
import { MOVE_TOTAL_MS } from '@web/battles/vfx/timing';
import { prepareVfxAssets } from '@web/battles/vfx/useVfxAssets';
import { SoundPlayer } from '@web/battles/audio/SoundPlayer';
import { catalog, examples, ownTeamNames } from './examples';
import { createCutin, timing } from './cutin';
import { reveal } from './sweep';
import '@web/style.css';
import '@web/battles/battle-ui.css';
import './study.css';

const sound = new SoundPlayer();
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const art = examples.map(async example => {
  const image = new Image();
  image.src = example.sprite;
  await image.decode();
  return image;
});
const noop = () => {};
const reducedDuration = 1100;

function Study() {
  const [index, choose] = useState(0);
  const [muted, mute] = useState(false);
  const [reduced, reduce] = useState(motionPreference.matches);
  const [phase, setPhase] = useState('poster');
  const [alert, setAlert] = useState('');
  const canvas = useRef();
  const renderer = useRef();
  const frame = useRef();
  const run = useRef(0);
  const time = useRef(timing.poster);
  const example = examples[index];
  const running = ['loading', 'cutin', 'move'].includes(phase);
  const moving = phase === 'move' && !reduced;
  const { event } = example;

  function show(ms) {
    time.current = ms;
    renderer.current?.draw(ms);
  }
  function stop(next = 'idle') {
    run.current++;
    cancelAnimationFrame(frame.current);
    sound.stopAll();
    show(next === 'poster' ? timing.poster : 0);
    setPhase(next);
  }

  useLayoutEffect(() => {
    let active = true;
    renderer.current = null;
    const observer = new ResizeObserver(() => {
      renderer.current?.resize();
      show(time.current);
    });
    observer.observe(canvas.current);
    art[index].catch(() => {
      if (active) setAlert('Portrait unavailable.');
      return null;
    }).then(image => {
      if (!active) return;
      renderer.current = createCutin(canvas.current, example, image);
      show(time.current);
    });
    return () => { active = false; observer.disconnect(); };
  }, [index]);

  useEffect(() => {
    const hidden = () => { if (document.hidden) stop(); };
    const preference = () => { stop('poster'); reduce(motionPreference.matches); };
    const escape = e => { if (e.key === 'Escape') stop(); };
    document.addEventListener('visibilitychange', hidden);
    document.addEventListener('keydown', escape);
    motionPreference.addEventListener('change', preference);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      document.removeEventListener('keydown', escape);
      motionPreference.removeEventListener('change', preference);
      stop();
    };
  }, []);

  useEffect(() => { sound.setVolume(muted ? 0 : .63); }, [muted]);

  async function play() {
    stop('loading');
    const id = run.current;
    setAlert('');
    const audioReady = sound.unlock().then(unlocked => {
      if (!unlocked) throw new Error();
      sound.setVolume(muted ? 0 : .63);
      return sound.warm([reveal, example.cry, example.attack]);
    }).catch(() => { if (id === run.current) setAlert('SFX could not start.'); });
    await Promise.allSettled([audioReady, art[index], prepareVfxAssets()]);
    if (run.current !== id) return;

    const cue = (clip, delayMs, maxSeconds) => {
      sound.play({ clip, delayMs, maxSeconds }).then(ok => {
        if (ok === false && id === run.current) setAlert('A sound could not load.');
      });
    };
    const start = performance.now();
    const intro = reduced ? reducedDuration : timing.end;
    let moveStart;
    setPhase('cutin');
    if (!reduced) cue(reveal, 0, .59);
    cue(example.cry, reduced ? 0 : timing.cry, (intro - (reduced ? 0 : timing.cry)) / 1000);
    const tick = now => {
      if (id !== run.current) return;
      const elapsed = now - start;
      if (elapsed < intro) {
        show(reduced ? timing.poster : elapsed);
      } else if (moveStart === undefined) {
        show(0);
        moveStart = now;
        setPhase('move');
        const attack = example.attack;
        cue(attack, reduced ? 0 : attack.delayMs, (MOVE_TOTAL_MS - attack.delayMs) / 1000);
      } else if (now - moveStart >= MOVE_TOTAL_MS) {
        stop();
        return;
      }
      frame.current = requestAnimationFrame(tick);
    };
    tick(start);
  }

  return <>
    <header>
      <h1>Ultimate moves</h1>
      <div className="options">
        <label><input type="checkbox" checked={reduced} onChange={e => {
          stop('poster'); reduce(e.target.checked);
        }} /> Reduce motion</label>
        <button className="ui-button" aria-pressed={muted} onClick={() => mute(!muted)}>
          {muted ? 'Unmute' : 'Mute'}
        </button>
      </div>
    </header>
    <section className="stage" aria-label={example.pokemon.name + ' uses ' + example.name}>
      <div inert="">
        <BattleGrid view={example.view} ownTeamNames={ownTeamNames} catalog={catalog}
          targetIds={[]} primaryTargetId={moving ? event.primaryTargetId : null}
          patternTiles={moving ? event.patternTiles : []} affectedIds={moving ? event.targetIds : []}
          playback={moving} motionEvent={moving ? event : undefined} reducedMotion={reduced}
          highlightedId={null} onChooseTarget={noop} onInspect={noop} onHover={noop} />
      </div>
      <canvas ref={canvas} aria-hidden="true" />
    </section>
    <div className="controls ui-panel">
      <div className="choices">
        {examples.map((item, i) => <button key={item.id} className="ui-button"
          aria-pressed={index === i} onClick={() => {
            stop('poster'); setAlert(''); choose(i);
          }}>
          <img src={item.sprite} alt="" />
          <span><small>{item.ally ? 'Ally' : 'Rival'}</small>{item.pokemon.name}</span>
        </button>)}
      </div>
      <button className="ui-button ui-button--primary play" onClick={() => running ? stop() : play()}>
        <i className={running ? 'skip' : 'start'} aria-hidden="true" />
        {running ? 'Skip' : phase === 'idle' ? 'Replay' : 'Play'}
      </button>
    </div>
    <div role="status">{alert}</div>
  </>;
}
createRoot(document.querySelector('#study')).render(<Study />);
