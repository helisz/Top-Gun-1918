import Phaser from 'phaser';

const transitioningScenes = new WeakSet<Phaser.Scene>();

/** Safe short haptic vibration on supported mobile browsers (Android Chrome). */
export function triggerHaptic(ms = 12): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore unsupported or blocked vibrate calls
  }
}

/**
 * Plays a short dark sepia fade-in when entering a scene and briefly locks input
 * (default 220ms) so lingering touches from the previous screen cannot cause mis-taps.
 */
export function enterSceneFade(scene: Phaser.Scene, fadeMs = 170, guardMs = 220): void {
  transitioningScenes.delete(scene);
  if (scene.input) {
    scene.input.enabled = false;
  }
  scene.cameras.main.fadeIn(fadeMs, 14, 12, 10);
  scene.time.delayedCall(guardMs, () => {
    if (scene.sys?.isActive() && scene.input && !transitioningScenes.has(scene)) {
      scene.input.enabled = true;
    }
  });
}

/**
 * Smoothly fades out the current scene (140ms) while immediately locking input
 * to prevent double-taps or accidental clicks during page transitions.
 */
export function transitionToScene(
  scene: Phaser.Scene,
  targetKey: string,
  data?: object,
  options?: { fadeMs?: number; stopHud?: boolean; launchHud?: boolean }
): void {
  if (transitioningScenes.has(scene)) return;
  transitioningScenes.add(scene);

  if (scene.input) {
    scene.input.enabled = false;
  }

  const fadeMs = options?.fadeMs ?? 140;
  let launched = false;
  const finish = (): void => {
    if (launched) return;
    launched = true;
    transitioningScenes.delete(scene);
    if (options?.stopHud && scene.scene.isActive('HudScene')) {
      scene.scene.stop('HudScene');
    }
    scene.scene.start(targetKey, data);
    if (options?.launchHud) {
      scene.scene.launch('HudScene');
    }
  };

  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, finish);
  scene.cameras.main.fadeOut(fadeMs, 14, 12, 10);

  // Safety fallback in case camera fade event is interrupted
  window.setTimeout(finish, fadeMs + 90);
}
