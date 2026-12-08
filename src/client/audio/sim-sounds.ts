/**
 * Maps simulation events from the board to sounds. One sound per event:
 *  - impact: procedural wood/metal knock (soft contacts are left to the
 *    rolling loop, which the board drives through `ballMotion`)
 *  - fan_enter / gear_contact: recorded activation whir when loaded, else the
 *    procedural fan/gear loop (never both)
 *  - conveyor / magnet: procedural loops (no recorded replacement supplied)
 *  - success / fail: handled from runFinished so they never double up
 */
import type { SimEvent } from '../../shared/sim/types.ts';
import type { AudioManager } from './manager.ts';

export function playSimEvent(audio: AudioManager, ev: SimEvent): void {
  switch (ev.type) {
    case 'impact': {
      const s = ev.strength ?? 300;
      if (s < 60) return;
      const intensity = Math.min(1, s / 700);
      audio.play(ev.material === 'metal' ? 'metal_impact' : 'wood_impact', ev.material === 'rubber' ? intensity * 0.6 : intensity);
      return;
    }
    case 'lever_hit':
      audio.play('wood_impact', 0.8);
      return;
    case 'bumper':
      audio.play('bumper_boing', 1, ev.partId);
      return;
    case 'basket_enter':
      audio.play('metal_impact', 0.7);
      return;
    case 'fan_enter':
      if (audio.has('fan_activate')) audio.play('fan_activate', 1, ev.partId);
      else audio.touchLoop('fan_loop', 1500);
      return;
    case 'gear_contact':
      if (audio.has('gear_activate')) audio.play('gear_activate', 1, ev.partId);
      else audio.touchLoop('gear_loop', 700);
      return;
    case 'magnet_enter':
      audio.touchLoop('magnet_hum_loop', 1500);
      return;
    case 'conveyor_contact':
      audio.touchLoop('conveyor_loop', 700);
      return;
    case 'success':
    case 'fail':
      return;
  }
}
