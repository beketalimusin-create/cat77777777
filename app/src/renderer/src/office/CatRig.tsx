import type { AgentId, AgentState } from '../../../shared/types'
import { CAT_LAYERS } from './cats'

// A painted cat at its desk, built from transparent layers (see scratch/catrig/paint_cats.py).
// Every cat shares one rig: the same pivots, so one set of CSS animations drives all twelve.
const STATE: Record<AgentState, string> = {
  idle: 'rig-idle',
  waiting: 'rig-idle',
  thinking: 'rig-working',
  done: 'rig-done',
  error: 'rig-error',
}

export function CatRig({ id, state, seed = 0 }: { id: AgentId; state: AgentState; seed?: number }): React.JSX.Element {
  const has = new Set(CAT_LAYERS[id] ?? [])
  const src = (n: string): string => `./cats/${id}/${n}.webp`
  const L = (n: string, cls = ''): React.JSX.Element | null =>
    has.has(n) ? <img className={`rl ${cls}`} src={src(n)} alt="" draggable={false} /> : null
  // desync the cats: each one breathes, blinks and twitches on its own clock
  const style = { '--d': `${-(seed * 0.73) % 7}s` } as React.CSSProperties
  // the eye mask must be an inline url (a url inside a CSS variable resolves against the stylesheet in the build)
  const mask = `url(${src('eyemask')})`
  const eyes = { WebkitMaskImage: mask, maskImage: mask } as React.CSSProperties
  return (
    <div className={`rig ${STATE[state]}`} style={style}>
      <div className="rig-in">
      {L('back')}
      {L('glow', 'r-glow')}
      {state === 'thinking' ? <div className="r-scan" /> : null}
      {L('tail', 'r-tail')}
      <div className="rl r-body">
        {L('body')}
        {L('neck')}
      </div>
      <div className="rl r-head">
        {L('earL', 'r-earL')}
        {L('earR', 'r-earR')}
        {L('head')}
        {L('socket')}
        <div className="rl r-eyes" style={eyes}>{L('iris', 'r-iris')}</div>
        {L('lids', 'r-lids')}
        {L('acc')}
      </div>
      {L('desk')}
      {L('pawL', 'r-pawL')}
      {L('pawR', 'r-pawR')}
      {L('steam', 'r-steam')}
      </div>
    </div>
  )
}
