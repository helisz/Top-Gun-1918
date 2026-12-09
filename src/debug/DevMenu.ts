import { tuning } from '../config/constants';
import type { PoolStats } from '../core/PoolManager';
import type { EnemyArchetype } from '../entities/Enemy';

export interface DevActions {
  clearScreen: () => void;
  spawnEnemy: (type: EnemyArchetype) => void;
  addStars: (amount: number) => void;
  fullHeal: () => void;
}

/**
 * Collapsible HTML Developer Mode drawer + live Perf HUD.
 * Activates automatically on `import.meta.env.DEV`, `?dev=1`, or 5 rapid taps in MenuScene.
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
    const params = new URLSearchParams(window.location.search);
    if (import.meta.env.DEV || params.get('dev') === '1') {
      this.enable();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public bindActions(actions: DevActions | null): void {
    this.actions = actions;
  }

  /** Mobile hidden gesture: 5 rapid taps within 2 seconds on title/version. */
  public registerSecretTap(): boolean {
    const now = performance.now();
    if (now - this.lastTapTime > 1500) {
      this.tapCount = 0;
    }
    this.lastTapTime = now;
    this.tapCount++;
    if (this.tapCount >= 5) {
      this.tapCount = 0;
      this.enable();
      this.showToast('DEV MODE UNLOCKED');
      return true;
    }
    return false;
  }

  public enable(): void {
    if (this.enabled) return;
    this.enabled = true;
    this.mountDom();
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

    // Live Perf HUD (top-left below game HP bar)
    const perf = document.createElement('div');
    Object.assign(perf.style, {
      position: 'fixed',
      top: 'calc(var(--sat, 0px) + 58px)',
      left: '8px',
      background: 'rgba(14, 14, 14, 0.72)',
      border: '1px solid rgba(255, 183, 3, 0.35)',
      borderRadius: '4px',
      padding: '4px 6px',
      lineHeight: '1.35',
      whiteSpace: 'pre',
      pointerEvents: 'none',
    });
    root.appendChild(perf);

    // Floating DEV button
    const btn = document.createElement('button');
    btn.textContent = 'DEV';
    Object.assign(btn.style, {
      position: 'fixed',
      top: 'calc(var(--sat, 0px) + 56px)',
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

    // Collapsible Drawer
    const drawer = document.createElement('div');
    Object.assign(drawer.style, {
      position: 'fixed',
      top: 'calc(var(--sat, 0px) + 90px)',
      right: '8px',
      width: '235px',
      maxHeight: '72dvh',
      overflowY: 'auto',
      background: 'rgba(18, 17, 15, 0.94)',
      border: '1px solid rgba(255, 183, 3, 0.6)',
      borderRadius: '8px',
      padding: '10px',
      display: 'none',
      pointerEvents: 'auto',
      boxShadow: '0 8px 24px rgba(0,0,0,0.55)',
    });
    drawer.addEventListener('pointerdown', (e) => e.stopPropagation());

    drawer.innerHTML = `
      <div style="font-weight:700;color:#ffb703;margin-bottom:8px;border-bottom:1px solid #333;padding-bottom:4px;">
        TOP-GUN 1918 DEV MENU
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

        <div style="border-top:1px solid #333;padding-top:6px;display:grid;grid-template-columns:1fr 1fr;gap:4px;">
          <button id="dev-spawn-fokker" style="padding:5px;background:#3a2320;color:#fff;border:1px solid #8c3b32;border-radius:4px;cursor:pointer;">+ Fokker</button>
          <button id="dev-spawn-sniper" style="padding:5px;background:#26323d;color:#fff;border:1px solid #526b82;border-radius:4px;cursor:pointer;">+ Sniper</button>
          <button id="dev-spawn-flak" style="padding:5px;background:#363127;color:#fff;border:1px solid #7d7058;border-radius:4px;cursor:pointer;">+ Flak 88</button>
          <button id="dev-clear" style="padding:5px;background:#592222;color:#fff;border:1px solid #d63838;border-radius:4px;cursor:pointer;">Clear All</button>
          <button id="dev-heal" style="padding:5px;background:#22402b;color:#fff;border:1px solid #4ea867;border-radius:4px;cursor:pointer;">Full Heal</button>
          <button id="dev-stars" style="padding:5px;background:#4a3c14;color:#ffd166;border:1px solid #ffb703;border-radius:4px;cursor:pointer;">+1000 ★</button>
        </div>
      </div>
    `;

    root.appendChild(drawer);
    document.body.appendChild(root);

    this.rootEl = root;
    this.drawerEl = drawer;
    this.perfEl = perf;

    const q = <T extends HTMLElement>(id: string): T => drawer.querySelector(`#${id}`) as T;

    q<HTMLInputElement>('dev-perf').onchange = (e) => {
      tuning.showPerfHud = (e.target as HTMLInputElement).checked;
      if (this.perfEl) this.perfEl.style.display = tuning.showPerfHud ? 'block' : 'none';
    };
    q<HTMLInputElement>('dev-hitboxes').onchange = (e) => {
      tuning.showHitboxes = (e.target as HTMLInputElement).checked;
    };
    q<HTMLInputElement>('dev-rig').onchange = (e) => {
      tuning.showRigDebug = (e.target as HTMLInputElement).checked;
    };
    q<HTMLInputElement>('dev-god').onchange = (e) => {
      tuning.godMode = (e.target as HTMLInputElement).checked;
    };
    q<HTMLInputElement>('dev-maxwep').onchange = (e) => {
      tuning.maxWeapon = (e.target as HTMLInputElement).checked;
    };

    q<HTMLInputElement>('dev-sens').oninput = (e) => {
      tuning.dragSensitivity = parseFloat((e.target as HTMLInputElement).value);
      q<HTMLSpanElement>('dev-sens-val').textContent = `${tuning.dragSensitivity.toFixed(2)}x`;
    };
    q<HTMLInputElement>('dev-slow').oninput = (e) => {
      tuning.slowMoScale = parseFloat((e.target as HTMLInputElement).value);
      q<HTMLSpanElement>('dev-slow-val').textContent = `${tuning.slowMoScale.toFixed(2)}x`;
    };
    q<HTMLInputElement>('dev-spd').oninput = (e) => {
      tuning.globalTimeScale = parseFloat((e.target as HTMLInputElement).value);
      q<HTMLSpanElement>('dev-spd-val').textContent = `${tuning.globalTimeScale.toFixed(1)}x`;
    };

    q<HTMLButtonElement>('dev-spawn-fokker').onclick = () => this.actions?.spawnEnemy('fokker');
    q<HTMLButtonElement>('dev-spawn-sniper').onclick = () => this.actions?.spawnEnemy('albatros');
    q<HTMLButtonElement>('dev-spawn-flak').onclick = () => this.actions?.spawnEnemy('flak');
    q<HTMLButtonElement>('dev-clear').onclick = () => this.actions?.clearScreen();
    q<HTMLButtonElement>('dev-heal').onclick = () => this.actions?.fullHeal();
    q<HTMLButtonElement>('dev-stars').onclick = () => this.actions?.addStars(1000);
  }

  public updatePerf(fps: number, dtMs: number, stats: PoolStats, timeScale: number): void {
    if (!this.enabled || !this.perfEl) return;
    if (!tuning.showPerfHud) {
      this.perfEl.style.display = 'none';
      return;
    }
    this.perfEl.style.display = 'block';
    const dpr = Math.min(window.devicePixelRatio || 1, 2).toFixed(1);
    this.perfEl.textContent =
      `FPS: ${Math.round(fps)} (${dtMs.toFixed(1)}ms) DPR:${dpr} TS:${timeScale.toFixed(2)}x\n` +
      `PB:${stats.playerBullets} EB:${stats.enemyBullets} EN:${stats.enemies} ★:${stats.stars} VFX:${stats.vfx}`;
  }

  public destroy(): void {
    this.rootEl?.remove();
    this.drawerEl = null;
    this.perfEl = null;
    this.mounted = false;
  }
}

export const devMenu = new DevMenuImpl();
