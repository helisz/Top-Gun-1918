import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, tuning } from '../config/constants';
import { toLogicalPoint } from '../config/render';
import { audioManager } from './AudioManager';

export interface InputCallbacks {
  onTwoFingerSkill: () => void;
  onSlowMoChange: (isSlowMo: boolean) => void;
}

/**
 * Sky Force Reloaded-style mobile touch controller:
 * - 1:1 relative drag (finger never obscures aircraft) with configurable sensitivity (default 1.15x)
 * - Soft boundary clamping
 * - Smooth Release Slow-Mo (0.25x) when finger lifts
 * - Two-finger tap shortcut for special weapon
 */
export class InputController {
  private readonly scene: Phaser.Scene;
  private readonly callbacks: InputCallbacks;

  private activePointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private deltaX = 0;
  private deltaY = 0;
  private isTouching = false;
  private hasStartedTouch = false;

  private currentSlowMoScale = 1.0;
  private slowMoNotified = false;

  private readonly keys?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    UP: Phaser.Input.Keyboard.Key;
    DOWN: Phaser.Input.Keyboard.Key;
    LEFT: Phaser.Input.Keyboard.Key;
    RIGHT: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
  };

  constructor(scene: Phaser.Scene, callbacks: InputCallbacks) {
    this.scene = scene;
    this.callbacks = callbacks;

    // Enable 2nd pointer for two-finger quick skill on mobile
    scene.input.addPointer(1);

    scene.input.on('pointerdown', this.handlePointerDown, this);
    scene.input.on('pointermove', this.handlePointerMove, this);
    scene.input.on('pointerup', this.handlePointerUp, this);
    scene.input.on('pointerupoutside', this.handlePointerUp, this);

    if (scene.input.keyboard) {
      this.keys = {
        W: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        UP: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        DOWN: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        LEFT: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        RIGHT: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        SPACE: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      };
      this.keys.SPACE.on('down', () => this.callbacks.onTwoFingerSkill());
    }
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    audioManager.unlock();
    const pt = toLogicalPoint(pointer);

    if (this.activePointerId === null) {
      this.activePointerId = pointer.id;
      this.lastPointerX = pt.x;
      this.lastPointerY = pt.y;
      this.isTouching = true;
      this.hasStartedTouch = true;
    } else if (pointer.id !== this.activePointerId) {
      // Second finger tap while holding -> trigger quick special weapon
      this.callbacks.onTwoFingerSkill();
    }
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.activePointerId || !pointer.isDown) return;
    const pt = toLogicalPoint(pointer);
    const dx = (pt.x - this.lastPointerX) * tuning.dragSensitivity;
    const dy = (pt.y - this.lastPointerY) * tuning.dragSensitivity;
    this.deltaX += dx;
    this.deltaY += dy;
    this.lastPointerX = pt.x;
    this.lastPointerY = pt.y;
  }

  private handlePointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id === this.activePointerId) {
      this.activePointerId = null;
      this.isTouching = false;
    }
  }

  public isFiring(): boolean {
    if (this.isTouching) return true;
    // Desktop keyboard fallback
    if (this.keys) {
      const moving =
        this.keys.W.isDown ||
        this.keys.A.isDown ||
        this.keys.S.isDown ||
        this.keys.D.isDown ||
        this.keys.UP.isDown ||
        this.keys.DOWN.isDown ||
        this.keys.LEFT.isDown ||
        this.keys.RIGHT.isDown;
      if (moving) return true;
    }
    return false;
  }

  public consumeMovement(rawDtSec: number, currentX: number, currentY: number): { x: number; y: number; vx: number } {
    let dx = this.deltaX;
    let dy = this.deltaY;
    this.deltaX = 0;
    this.deltaY = 0;

    // Desktop keyboard support for testing
    if (this.keys && !this.isTouching) {
      const speed = 380 * rawDtSec;
      if (this.keys.A.isDown || this.keys.LEFT.isDown) dx -= speed;
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) dx += speed;
      if (this.keys.W.isDown || this.keys.UP.isDown) dy -= speed;
      if (this.keys.S.isDown || this.keys.DOWN.isDown) dy += speed;
    }

    const marginX = 28;
    const minY = 84;
    const maxY = GAME_HEIGHT - 64;

    const nextX = Phaser.Math.Clamp(currentX + dx, marginX, GAME_WIDTH - marginX);
    const nextY = Phaser.Math.Clamp(currentY + dy, minY, maxY);
    const vx = rawDtSec > 0 ? (nextX - currentX) / rawDtSec : 0;

    return { x: nextX, y: nextY, vx };
  }

  /** Smoothly interpolates time scale down to tuning.slowMoScale when finger lifts. */
  public updateTimeScale(rawDtSec: number): number {
    const wantSlowMo = this.hasStartedTouch && !this.isTouching;
    const target = wantSlowMo ? tuning.slowMoScale : 1.0;
    const lerpRate = Math.min(1, rawDtSec * 12);
    this.currentSlowMoScale = Phaser.Math.Linear(this.currentSlowMoScale, target, lerpRate);

    if (wantSlowMo !== this.slowMoNotified) {
      this.slowMoNotified = wantSlowMo;
      audioManager.setSlowMoFilter(wantSlowMo);
      this.callbacks.onSlowMoChange(wantSlowMo);
    }

    return this.currentSlowMoScale * tuning.globalTimeScale;
  }

  public resetTouch(): void {
    this.activePointerId = null;
    this.isTouching = false;
    this.deltaX = 0;
    this.deltaY = 0;
  }

  public destroy(): void {
    this.scene.input.off('pointerdown', this.handlePointerDown, this);
    this.scene.input.off('pointermove', this.handlePointerMove, this);
    this.scene.input.off('pointerup', this.handlePointerUp, this);
    this.scene.input.off('pointerupoutside', this.handlePointerUp, this);
  }
}
