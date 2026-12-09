import { tuning } from '../config/constants';
import { audioManager } from '../core/AudioManager';
import type { PoolStats } from '../core/PoolManager';
import { saveManager } from '../core/SaveManager';
import type { EnemyArchetype } from '../entities/Enemy';

export type MiniGameKind = 'takeoff' | 'refuel' | 'landing';

export interface DevActions {
  clearScreen: () => void;
  spawnEnemy: (type: EnemyArchetype) => void;
  spawnRescue: () => void;
  jumpToPhase: (phase: number) => void;
  launchMiniGame: (kind: MiniGameKind) => void;
  addStars: (amount: number) => void;
  fullHeal: () => void;
}

const DEV_STORAGE_KEY = 'topgun1918_dev_v1';

interface PersistedDevState {
  enabled: boolean;
  dragSensitivity: number;
  slowMoScale: number;
  globalTimeScale: number;
  godMode: boolean;
  maxWeapon: boolean;
  showHitboxes: boolean;
  showRigDebug: boolean;
  showPerfHud: boolean;
  hd2dEnabled: boolean;
  light2dEnabled: boolean;
  bgmEnabled: boolean;
}

/**
 * Collapsible HTML Developer Mode drawer + live Perf HUD.
 * Persists enabled state and all tuning parameters in localStorage.
 * Activates on `import.meta.env.DEV`, `?dev=1`, persisted flag, or 5 rapid taps in MenuScene.
 */
class DevMenuImpl {
  private enabled = false;
  private open = false;
  private mounted = false;

  private rootEl: HTMLDivElement | null = null;
  private drawerEl: HTMLDivElement | null = null;
  private perfEl: HTMLDivElement | null = null;

  private actions: DevActions | null = null;
  private tapCount = 0;
  private lastTapTime = 0;

  public init(): void {
    this.loadPersisted();
    const params = new URLSearchParams(window.location.search);
    if (import.meta.env.DEV || params.get('dev') === '1' || this.enabled) {
      this.enable();
    }
  }

  private loadPersisted(): void {
    try {
      const raw = localStorage.getItem(DEV_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedDevState>;
      if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled;
      if (typeof parsed.dragSensitivity === 'number') tuning.dragSensitivity = parsed.dragSensitivity;
      if (typeof parsed.slowMoScale === 'number') tuning.slowMoScale = parsed.slowMoScale;
      if (typeof parsed.globalTimeScale === 'number') tuning.globalTimeScale = parsed.globalTimeScale;
      if (typeof parsed.godMode === 'boolean') tuning.godMode = parsed.godMode;
      if (typeof parsed.maxWeapon === 'boolean') tuning.maxWeapon = parsed.maxWeapon;
      if (typeof parsed.showHitboxes === 'boolean') tuning.showHitboxes = parsed.showHitboxes;
      if (typeof parsed.showRigDebug === 'boolean') tuning.showRigDebug = parsed.showRigDebug;
      if (typeof parsed.showPerfHud === 'boolean') tuning.showPerfHud = parsed.showPerfHud;
      if (typeof parsed.hd2dEnabled === 'boolean') tuning.hd2dEnabled = parsed.hd2dEnabled;
      if (typeof parsed.light2dEnabled === 'boolean') tuning.light2dEnabled = parsed.light2dEnabled;
      if (typeof parsed.bgmEnabled === 'boolean') tuning.bgmEnabled = parsed.bgmEnabled;
    } catch {
      // Ignore storage errors
    }
  }

  private persist(): void {
    try {
      const state: PersistedDevState = {
        enabled: this.enabled,
        dragSensitivity: tuning.dragSensitivity,
        slowMoScale: tuning.slowMoScale,
        globalTimeScale: tuning.globalTimeScale,
        godMode: tuning.godMode,
        maxWeapon: tuning.maxWeapon,
        showHitboxes: tuning.showHitboxes,
        showRigDebug: tuning.showRigDebug,
        showPerfHud: tuning.showPerfHud,
        hd2dEnabled: tuning.hd2dEnabled,
        light2dEnabled: tuning.light2dEnabled,
        bgmEnabled: tuning.bgmEnabled,
      };
      localStorage.setItem(DEV_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public bindActions(actions: DevActions | null): void {
    this.actions = actions;
  }

  /** Mobile hidden gesture: 5 rapid taps within 1.5s toggles Dev Mode ON/OFF and saves locally. */
  public registerSecretTap(): boolean {
    const now = performance.now();
    if (now - this.lastTapTime > 1500) {
      this.tapCount = 0;
    }
    this.lastTapTime = now;
    this.tapCount++;
    if (this.tapCount >= 5) {
      this.tapCount = 0;
      if (this.enabled) {
        this.disable();
        this.showToast('DEV MODE CLOSED (SAVED)');
      } else {
        this.enable();
        this.showToast('DEV MODE UNLOCKED (SAVED)');
      }
      return true;
    }
    return false;
  }

  public enable(): void {
    this.enabled = true;
    this.persist();
    this.mountDom();
  }

  public disable(): void {
    this.enabled = false;
    this.open = false;
    this.persist();
    this.destroy();
  }

  private showToast(msg: string): void {
    const el = document.createElement('div');
    el.textContent = msg;
    Object.assign(el.style, {
      position: 'fixed',
      top: 'calc(var(--sat, 0px) + 56px)',
      left: '50%',
      transform: 'translateX(-50%)',
      background: 'rgba(20, 18, 16, 0.92)',
      color: '#ffb703',
      border: '1px solid #ffb703',
      padding: '6px 14px',
      borderRadius: '6px',
      fontSize: '12px',
      fontWeight: '700',
      zIndex: '10000',
      pointerEvents: 'none',
    });
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 1600);
  }

  private mountDom(): void {
    if (this.mounted) return;
    this.mounted = true;

    const root = document.createElement('div');
    root.id = 'dev-menu-root';
    Object.assign(root.style, {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '9999',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: '11px',
      color: '#f2efe9',
    });

    const perf = document.createElement('div');
    Object.assign(perf.style, {
      position: 'fixed',
      top: 'calc(var(--sat, 0px) + 60px)',
      left: '8px',
      background: 'rgba(14, 14, 14, 0.72)',
      border: '1px solid rgba(255, 183, 3, 0.35)',
      borderRadius: '4px',
      padding: '4px 6px',
      lineHeight: '1.35',
      whiteSpace: 'pre',
      pointerEvents: 'none',
      display: tuning.showPerfHud ? 'block' : 'none',
    });
    root.appendChild(perf);

    const btn = document.createElement('button');
    btn.textContent = 'DEV';
    Object.assign(btn.style, {
      position: 'fixed',
      top: 'calc(var(--sat, 0px) + 60px)',
      right: '8px',
      background: 'rgba(20, 18, 16, 0.85)',
      color: '#ffb703',
      border: '1px solid #ffb703',
      borderRadius: '5px',
      padding: '5px 9px',
      fontWeight: '700',
      fontSize: '11px',
      cursor: 'pointer',
      pointerEvents: 'auto',
    });
    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.open = !this.open;
      if (this.drawerEl) {
        this.drawerEl.style.display = this.open ? 'block' : 'none';
      }
    });
    root.appendChild(btn);

    const drawer = document.createElement('div');
    Object.assign(drawer.style, {
      position: 'fixed',
      top: 'calc(var(--sat, 0px) + 94px)',
      right: '8px',
      width: '248px',
      maxHeight: '76dvh',
      overflowY: 'auto',
      background: 'rgba(18, 17, 15, 0.95)',
      border: '1px solid rgba(255, 183, 3, 0.65)',
      borderRadius: '8px',
      padding: '10px',
      display: 'none',
      pointerEvents: 'auto',
      boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
    });
    drawer.addEventListener('pointerdown', (e) => e.stopPropagation());

    drawer.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;font-weight:700;color:#ffb703;margin-bottom:8px;border-bottom:1px solid #333;padding-bottom:4px;">
        <span>DEV MENU (LOCAL)</span>
        <button id="dev-close-mode" style="background:none;border:1px solid #666;color:#aaa;font-size:10px;border-radius:3px;padding:1px 5px;cursor:pointer;">Hide</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>Perf HUD</span><input id="dev-perf" type="checkbox" ${tuning.showPerfHud ? 'checked' : ''} />
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>Hitboxes (10x10/Magnet)</span><input id="dev-hitboxes" type="checkbox" ${tuning.showHitboxes ? 'checked' : ''} />
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>Rig Sockets &amp; States</span><input id="dev-rig" type="checkbox" ${tuning.showRigDebug ? 'checked' : ''} />
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>God Mode</span><input id="dev-god" type="checkbox" ${tuning.godMode ? 'checked' : ''} />
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>Max Weapon (5-way AP)</span><input id="dev-maxwep" type="checkbox" ${tuning.maxWeapon ? 'checked' : ''} />
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>HD-2D PostFX (Tilt-Shift)</span><input id="dev-hd2d" type="checkbox" ${tuning.hd2dEnabled ? 'checked' : ''} />
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>Light2D Point Lights</span><input id="dev-light2d" type="checkbox" ${tuning.light2dEnabled ? 'checked' : ''} />
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>WWI Dynamic BGM</span><input id="dev-bgm" type="checkbox" ${tuning.bgmEnabled ? 'checked' : ''} />
        </label>

        <div style="border-top:1px solid #333;padding-top:6px;">
          <div style="display:flex;justify-content:space-between;">
            <span>Drag Sens</span><span id="dev-sens-val">${tuning.dragSensitivity.toFixed(2)}x</span>
          </div>
          <input id="dev-sens" type="range" min="0.8" max="1.8" step="0.05" value="${tuning.dragSensitivity}" style="width:100%;" />
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;">
            <span>Release Slow-Mo</span><span id="dev-slow-val">${tuning.slowMoScale.toFixed(2)}x</span>
          </div>
          <input id="dev-slow" type="range" min="0.1" max="0.6" step="0.05" value="${tuning.slowMoScale}" style="width:100%;" />
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;">
            <span>Global Speed</span><span id="dev-spd-val">${tuning.globalTimeScale.toFixed(1)}x</span>
          </div>
          <input id="dev-spd" type="range" min="0.5" max="2.0" step="0.25" value="${tuning.globalTimeScale}" style="width:100%;" />
        </div>

        <div style="border-top:1px solid #333;padding-top:6px;">
          <div style="color:#aaa;margin-bottom:4px;">Phase Jump (In-Game):</div>
          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:3px;">
            <button id="dev-p1" style="padding:4px;background:#2a2d34;color:#fff;border:1px solid #555;border-radius:3px;cursor:pointer;">P1</button>
            <button id="dev-p2" style="padding:4px;background:#2d3a24;color:#ffd166;border:1px solid #6b8e23;border-radius:3px;cursor:pointer;">P2★</button>
            <button id="dev-p3" style="padding:4px;background:#2a2d34;color:#fff;border:1px solid #555;border-radius:3px;cursor:pointer;">P3</button>
            <button id="dev-p4" style="padding:4px;background:#3d2f18;color:#ffb703;border:1px solid #b58328;border-radius:3px;cursor:pointer;">P4🛒</button>
            <button id="dev-p5" style="padding:4px;background:#591d1d;color:#ff8585;border:1px solid #d63838;border-radius:3px;cursor:pointer;">BOSS</button>
          </div>
        </div>

        <div style="border-top:1px solid #333;padding-top:6px;">
          <div style="color:#aaa;margin-bottom:4px;">Mini-Games:</div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px;">
            <button id="dev-mg-takeoff" style="padding:4px;background:#233340;color:#90e0ef;border:1px solid #457b9d;border-radius:3px;cursor:pointer;">起飞</button>
            <button id="dev-mg-refuel" style="padding:4px;background:#233340;color:#90e0ef;border:1px solid #457b9d;border-radius:3px;cursor:pointer;">加油</button>
            <button id="dev-mg-landing" style="padding:4px;background:#233340;color:#90e0ef;border:1px solid #457b9d;border-radius:3px;cursor:pointer;">降落</button>
          </div>
        </div>

        <div style="border-top:1px solid #333;padding-top:6px;display:grid;grid-template-columns:1fr 1fr;gap:4px;">
          <button id="dev-spawn-fokker" style="padding:5px;background:#3a2320;color:#fff;border:1px solid #8c3b32;border-radius:4px;cursor:pointer;">+ Fokker</button>
          <button id="dev-spawn-sniper" style="padding:5px;background:#26323d;color:#fff;border:1px solid #526b82;border-radius:4px;cursor:pointer;">+ Sniper</button>
          <button id="dev-spawn-flak" style="padding:5px;background:#363127;color:#fff;border:1px solid #7d7058;border-radius:4px;cursor:pointer;">+ Flak 88</button>
          <button id="dev-spawn-uboot" style="padding:5px;background:#193242;color:#90e0ef;border:1px solid #3b7ea1;border-radius:4px;cursor:pointer;">+ U-Boot</button>
          <button id="dev-spawn-rescue" style="padding:5px;background:#1f3d2b;color:#95d5b2;border:1px solid #52b788;border-radius:4px;cursor:pointer;">+ Rescue</button>
          <button id="dev-clear" style="padding:5px;background:#592222;color:#fff;border:1px solid #d63838;border-radius:4px;cursor:pointer;">Clear All</button>
          <button id="dev-heal" style="padding:5px;background:#22402b;color:#fff;border:1px solid #4ea867;border-radius:4px;cursor:pointer;">Full Heal</button>
          <button id="dev-stars" style="padding:5px;background:#4a3c14;color:#ffd166;border:1px solid #ffb703;border-radius:4px;cursor:pointer;">+2000 ★</button>
          <button id="dev-unlock-all" style="padding:5px;background:#382647;color:#e0aaff;border:1px solid #9d4edd;border-radius:4px;cursor:pointer;">Unlock All</button>
          <button id="dev-reset-save" style="padding:5px;background:#3b1d1d;color:#ffadad;border:1px solid #a4161a;border-radius:4px;cursor:pointer;">Reset Save</button>
        </div>
      </div>
    `;

    root.appendChild(drawer);
    document.body.appendChild(root);

    this.rootEl = root;
    this.drawerEl = drawer;
    this.perfEl = perf;

    const q = <T extends HTMLElement>(id: string): T => drawer.querySelector(`#${id}`) as T;

    q<HTMLButtonElement>('dev-close-mode').onclick = () => this.disable();

    q<HTMLInputElement>('dev-perf').onchange = (e) => {
      tuning.showPerfHud = (e.target as HTMLInputElement).checked;
      if (this.perfEl) this.perfEl.style.display = tuning.showPerfHud ? 'block' : 'none';
      this.persist();
    };
    q<HTMLInputElement>('dev-hitboxes').onchange = (e) => {
      tuning.showHitboxes = (e.target as HTMLInputElement).checked;
      this.persist();
    };
    q<HTMLInputElement>('dev-rig').onchange = (e) => {
      tuning.showRigDebug = (e.target as HTMLInputElement).checked;
      this.persist();
    };
    q<HTMLInputElement>('dev-god').onchange = (e) => {
      tuning.godMode = (e.target as HTMLInputElement).checked;
      this.persist();
    };
    q<HTMLInputElement>('dev-maxwep').onchange = (e) => {
      tuning.maxWeapon = (e.target as HTMLInputElement).checked;
      this.persist();
    };
    q<HTMLInputElement>('dev-hd2d').onchange = (e) => {
      tuning.hd2dEnabled = (e.target as HTMLInputElement).checked;
      this.persist();
    };
    q<HTMLInputElement>('dev-light2d').onchange = (e) => {
      tuning.light2dEnabled = (e.target as HTMLInputElement).checked;
      this.persist();
    };
    q<HTMLInputElement>('dev-bgm').onchange = (e) => {
      tuning.bgmEnabled = (e.target as HTMLInputElement).checked;
      if (!tuning.bgmEnabled) {
        audioManager.setBgmMode('off');
      }
      this.persist();
    };

    q<HTMLInputElement>('dev-sens').oninput = (e) => {
      tuning.dragSensitivity = parseFloat((e.target as HTMLInputElement).value);
      q<HTMLSpanElement>('dev-sens-val').textContent = `${tuning.dragSensitivity.toFixed(2)}x`;
      this.persist();
    };
    q<HTMLInputElement>('dev-slow').oninput = (e) => {
      tuning.slowMoScale = parseFloat((e.target as HTMLInputElement).value);
      q<HTMLSpanElement>('dev-slow-val').textContent = `${tuning.slowMoScale.toFixed(2)}x`;
      this.persist();
    };
    q<HTMLInputElement>('dev-spd').oninput = (e) => {
      tuning.globalTimeScale = parseFloat((e.target as HTMLInputElement).value);
      q<HTMLSpanElement>('dev-spd-val').textContent = `${tuning.globalTimeScale.toFixed(1)}x`;
      this.persist();
    };

    q<HTMLButtonElement>('dev-p1').onclick = () => this.actions?.jumpToPhase(1);
    q<HTMLButtonElement>('dev-p2').onclick = () => this.actions?.jumpToPhase(2);
    q<HTMLButtonElement>('dev-p3').onclick = () => this.actions?.jumpToPhase(3);
    q<HTMLButtonElement>('dev-p4').onclick = () => this.actions?.jumpToPhase(4);
    q<HTMLButtonElement>('dev-p5').onclick = () => this.actions?.jumpToPhase(5);

    q<HTMLButtonElement>('dev-mg-takeoff').onclick = () => this.actions?.launchMiniGame('takeoff');
    q<HTMLButtonElement>('dev-mg-refuel').onclick = () => this.actions?.launchMiniGame('refuel');
    q<HTMLButtonElement>('dev-mg-landing').onclick = () => this.actions?.launchMiniGame('landing');

    q<HTMLButtonElement>('dev-spawn-fokker').onclick = () => this.actions?.spawnEnemy('fokker');
    q<HTMLButtonElement>('dev-spawn-sniper').onclick = () => this.actions?.spawnEnemy('albatros');
    q<HTMLButtonElement>('dev-spawn-flak').onclick = () => this.actions?.spawnEnemy('flak');
    q<HTMLButtonElement>('dev-spawn-uboot').onclick = () => this.actions?.spawnEnemy('uboot');
    q<HTMLButtonElement>('dev-spawn-rescue').onclick = () => this.actions?.spawnRescue();
    q<HTMLButtonElement>('dev-clear').onclick = () => this.actions?.clearScreen();
    q<HTMLButtonElement>('dev-heal').onclick = () => this.actions?.fullHeal();
    q<HTMLButtonElement>('dev-stars').onclick = () => {
      saveManager.addStars(2000);
      this.actions?.addStars(2000);
      this.showToast('+2000 ★ ADDED');
    };
    q<HTMLButtonElement>('dev-unlock-all').onclick = () => {
      saveManager.unlockAll();
      this.showToast('ALL PLANES UNLOCKED +10000 ★');
    };
    q<HTMLButtonElement>('dev-reset-save').onclick = () => {
      saveManager.reset();
      this.showToast('SAVE RESET');
    };
  }

  public updatePerf(
    fps: number,
    dtMs: number,
    stats: PoolStats,
    timeScale: number,
    canvasW?: number,
    canvasH?: number
  ): void {
    if (!this.enabled || !this.perfEl) return;
    if (!tuning.showPerfHud) {
      this.perfEl.style.display = 'none';
      return;
    }
    this.perfEl.style.display = 'block';
    const rawDpr = (window.devicePixelRatio || 1).toFixed(2);
    const renderDpr = Math.min(window.devicePixelRatio || 1, 2).toFixed(1);
    const textRes = Math.min(window.devicePixelRatio || 1, 3).toFixed(1);
    const vv = window.visualViewport;
    const vw = Math.round(vv?.width || window.innerWidth);
    const vh = Math.round(vv?.height || window.innerHeight);
    const sizeStr = canvasW && canvasH ? `${canvasW}x${canvasH}` : '';
    this.perfEl.textContent =
      `FPS:${Math.round(fps)} (${dtMs.toFixed(1)}ms) TS:${timeScale.toFixed(2)}x\n` +
      `DPR:${rawDpr} R:${renderDpr}x T:${textRes}x ${sizeStr}\n` +
      `VP:${vw}x${vh} PB:${stats.playerBullets} EB:${stats.enemyBullets} EN:${stats.enemies} ★:${stats.stars}`;
  }

  public destroy(): void {
    this.rootEl?.remove();
    this.drawerEl = null;
    this.perfEl = null;
    this.mounted = false;
  }
}

export const devMenu = new DevMenuImpl();
