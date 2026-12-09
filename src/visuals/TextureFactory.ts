import Phaser from 'phaser';

export const TEXTURES = {
  PLAYER_BANK_L2: 'player_bank_l2',
  PLAYER_BANK_L1: 'player_bank_l1',
  PLAYER_LEVEL: 'player_level',
  PLAYER_BANK_R1: 'player_bank_r1',
  PLAYER_BANK_R2: 'player_bank_r2',
  PROPELLER: 'propeller',
  SHADOW_PLANE: 'shadow_plane',
  ENEMY_FOKKER: 'enemy_fokker',
  ENEMY_ALBATROS: 'enemy_albatros',
  ENEMY_FLAK_BASE: 'enemy_flak_base',
  ENEMY_FLAK_TURRET: 'enemy_flak_turret',
  BULLET_PLAYER: 'bullet_player',
  BULLET_ENEMY: 'bullet_enemy',
  BULLET_SNIPER: 'bullet_sniper',
  STAR: 'star',
  PARTICLE_SPARK: 'particle_spark',
  PARTICLE_SMOKE: 'particle_smoke',
  PARTICLE_GLOW: 'particle_glow',
  CRATER: 'crater',
  CLOUD: 'cloud',
  TERRAIN_TILE: 'terrain_tile',
} as const;

/**
 * Generates crisp procedural greybox/pixel textures at boot.
 * In Phase 5, these keys map 1:1 to final HD-2D Texture Atlases with zero gameplay changes.
 */
export function generateProceduralTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEXTURES.PLAYER_LEVEL)) return;

  // 1. Player Sopwith Camel — 5 banking keyframes (-2, -1, 0, +1, +2)
  const bankConfigs: Array<{ key: string; wingScaleX: number; tiltOffset: number }> = [
    { key: TEXTURES.PLAYER_BANK_L2, wingScaleX: 0.72, tiltOffset: -4 },
    { key: TEXTURES.PLAYER_BANK_L1, wingScaleX: 0.86, tiltOffset: -2 },
    { key: TEXTURES.PLAYER_LEVEL, wingScaleX: 1.0, tiltOffset: 0 },
    { key: TEXTURES.PLAYER_BANK_R1, wingScaleX: 0.86, tiltOffset: 2 },
    { key: TEXTURES.PLAYER_BANK_R2, wingScaleX: 0.72, tiltOffset: 4 },
  ];

  for (const cfg of bankConfigs) {
    const g = scene.add.graphics();
    const cx = 32;
    const cy = 32;
    const halfWing = Math.round(25 * cfg.wingScaleX);

    // Tailplane
    g.fillStyle(0x556b45, 1);
    g.fillRect(cx - Math.round(10 * cfg.wingScaleX), cy + 16, Math.round(20 * cfg.wingScaleX), 6);

    // Fuselage (olive drab WWI canvas)
    g.fillStyle(0x697d4d, 1);
    g.fillRect(cx - 5, cy - 18, 10, 38);
    g.fillStyle(0x465434, 1);
    g.fillRect(cx - 5 + cfg.tiltOffset * 0.4, cy - 18, 3, 38);

    // Upper Biplane Wing
    g.fillStyle(0x7c935b, 1);
    g.fillRect(cx - halfWing, cy - 9, halfWing * 2, 13);
    g.lineStyle(1, 0x2f3a21, 1);
    g.strokeRect(cx - halfWing, cy - 9, halfWing * 2, 13);

    // RAF Roundels on wings
    if (halfWing >= 18) {
      for (const side of [-1, 1]) {
        const rx = cx + side * Math.round(halfWing * 0.65);
        g.fillStyle(0x1f3d7a, 1);
        g.fillCircle(rx, cy - 2, 4.5);
        g.fillStyle(0xf5f2e8, 1);
        g.fillCircle(rx, cy - 2, 2.8);
        g.fillStyle(0xc6362c, 1);
        g.fillCircle(rx, cy - 2, 1.4);
      }
    }

    // Engine cowling (brass/steel)
    g.fillStyle(0xb59b63, 1);
    g.fillRect(cx - 5, cy - 21, 10, 5);

    // Cockpit glint (subtle visual hint for 10x10 core hitbox)
    g.fillStyle(0x222629, 1);
    g.fillCircle(cx, cy + 3, 3.5);
    g.fillStyle(0xe8f4ff, 0.9);
    g.fillCircle(cx - 1, cy + 2, 1.4);

    g.generateTexture(cfg.key, 64, 64);
    g.destroy();
  }

  // 2. Spinning propeller blur
  {
    const g = scene.add.graphics();
    g.fillStyle(0xe6dec8, 0.75);
    g.fillRect(2, 3, 20, 2);
    g.fillStyle(0x3a3228, 1);
    g.fillCircle(12, 4, 2);
    g.generateTexture(TEXTURES.PROPELLER, 24, 8);
    g.destroy();
  }

  // 3. Altitude shadow
  {
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.35);
    g.fillRect(6, 18, 44, 12);
    g.fillRect(23, 8, 10, 36);
    g.fillRect(18, 38, 20, 6);
    g.generateTexture(TEXTURES.SHADOW_PLANE, 56, 56);
    g.destroy();
  }

  // 4. Enemy Fokker Dr.I (Red Triplane, facing down)
  {
    const g = scene.add.graphics();
    const cx = 24;
    const cy = 24;
    // Tail
    g.fillStyle(0x9b2226, 1);
    g.fillRect(cx - 8, cy - 18, 16, 5);
    // Fuselage
    g.fillStyle(0xba2d2d, 1);
    g.fillRect(cx - 4, cy - 16, 8, 30);
    // Wings
    g.fillStyle(0xd63838, 1);
    g.fillRect(cx - 20, cy - 3, 40, 10);
    g.lineStyle(1, 0x5c1212, 1);
    g.strokeRect(cx - 20, cy - 3, 40, 10);
    // Iron Cross markings
    for (const side of [-1, 1]) {
      const rx = cx + side * 13;
      g.fillStyle(0xf2efe9, 1);
      g.fillRect(rx - 3, cy - 1, 6, 6);
      g.fillStyle(0x1b1b1b, 1);
      g.fillRect(rx - 1, cy - 1, 2, 6);
      g.fillRect(rx - 3, cy + 1, 6, 2);
    }
    // Nose
    g.fillStyle(0x333333, 1);
    g.fillRect(cx - 4, cy + 13, 8, 4);
    g.generateTexture(TEXTURES.ENEMY_FOKKER, 48, 48);
    g.destroy();
  }

  // 5. Enemy Albatros D.Va (Sniper interceptor, dark slate + yellow nose)
  {
    const g = scene.add.graphics();
    const cx = 28;
    const cy = 28;
    g.fillStyle(0x454f59, 1);
    g.fillRect(cx - 9, cy - 20, 18, 5);
    g.fillStyle(0x5b6773, 1);
    g.fillRect(cx - 5, cy - 18, 10, 34);
    g.fillStyle(0x3b444d, 1);
    g.fillRect(cx - 24, cy - 4, 48, 11);
    g.lineStyle(1, 0x1e2429, 1);
    g.strokeRect(cx - 24, cy - 4, 48, 11);
    // Yellow sniper nose
    g.fillStyle(0xe8b931, 1);
    g.fillRect(cx - 5, cy + 12, 10, 6);
    g.generateTexture(TEXTURES.ENEMY_ALBATROS, 56, 56);
    g.destroy();
  }

  // 6. Ground Flak 88mm Base (2.5D south-facing thickness for HD-2D diorama feel)
  {
    const g = scene.add.graphics();
    // Drop shadow
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(8, 12, 42, 42, 6);
    // South-facing wall thickness
    g.fillStyle(0x3b352d, 1);
    g.fillRoundedRect(6, 10, 40, 40, 6);
    // Top lit face
    g.fillStyle(0x635b4d, 1);
    g.fillRoundedRect(6, 6, 40, 36, 6);
    g.lineStyle(2, 0x2b2620, 1);
    g.strokeRoundedRect(6, 6, 40, 36, 6);
    // Sandbag ring
    g.fillStyle(0x877b63, 1);
    g.fillCircle(26, 24, 14);
    g.generateTexture(TEXTURES.ENEMY_FLAK_BASE, 56, 56);
    g.destroy();
  }

  // 7. Ground Flak Turret (rotates independently)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x3f4447, 1);
    g.fillCircle(20, 20, 9);
    g.fillStyle(0x282b2e, 1);
    g.fillRect(20, 17, 18, 6);
    g.fillStyle(0xb5533c, 1);
    g.fillRect(34, 17, 4, 6);
    g.generateTexture(TEXTURES.ENEMY_FLAK_TURRET, 40, 40);
    g.destroy();
  }

  // 8. Player tracer bullet (crisp warm gold)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xfff3b0, 1);
    g.fillRoundedRect(2, 0, 4, 16, 2);
    g.fillStyle(0xffa62b, 0.85);
    g.fillRoundedRect(1, 4, 6, 12, 2);
    g.generateTexture(TEXTURES.BULLET_PLAYER, 8, 16);
    g.destroy();
  }

  // 9. Enemy bullet (High-contrast orange-red core + bright white outline for readability)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 8, 6.5);
    g.fillStyle(0xff3b2f, 1);
    g.fillCircle(8, 8, 4.6);
    g.fillStyle(0xffe169, 1);
    g.fillCircle(8, 8, 2.2);
    g.generateTexture(TEXTURES.BULLET_ENEMY, 16, 16);
    g.destroy();
  }

  // 10. Sniper bullet (bright magenta-white needle)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(2, 0, 8, 20, 4);
    g.fillStyle(0xff1e78, 1);
    g.fillRoundedRect(4, 2, 4, 16, 2);
    g.generateTexture(TEXTURES.BULLET_SNIPER, 12, 20);
    g.destroy();
  }

  // 11. Star pickup (golden brass WWI medal star)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xfff0a5, 1);
    g.fillCircle(12, 12, 9);
    g.fillStyle(0xffb703, 1);
    g.fillPoints(
      [
        { x: 12, y: 2 },
        { x: 14.8, y: 8.6 },
        { x: 22, y: 9.2 },
        { x: 16.5, y: 13.8 },
        { x: 18.2, y: 21 },
        { x: 12, y: 17.2 },
        { x: 5.8, y: 21 },
        { x: 7.5, y: 13.8 },
        { x: 2, y: 9.2 },
        { x: 9.2, y: 8.6 },
      ],
      true
    );
    g.generateTexture(TEXTURES.STAR, 24, 24);
    g.destroy();
  }

  // 12. Particles (Spark, Smoke, Additive Glow)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 5, 5);
    g.generateTexture(TEXTURES.PARTICLE_SPARK, 5, 5);
    g.destroy();
  }
  {
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 0.75);
    g.fillCircle(10, 10, 9);
    g.generateTexture(TEXTURES.PARTICLE_SMOKE, 20, 20);
    g.destroy();
  }
  {
    const g = scene.add.graphics();
    g.fillStyle(0xffaa33, 0.35);
    g.fillCircle(16, 16, 15);
    g.fillStyle(0xffe8a3, 0.7);
    g.fillCircle(16, 16, 7);
    g.generateTexture(TEXTURES.PARTICLE_GLOW, 32, 32);
    g.destroy();
  }

  // 13. Scorched ground crater
  {
    const g = scene.add.graphics();
    g.fillStyle(0x1f1b16, 0.7);
    g.fillCircle(24, 24, 18);
    g.fillStyle(0x383026, 0.6);
    g.fillCircle(24, 24, 11);
    g.generateTexture(TEXTURES.CRATER, 48, 48);
    g.destroy();
  }

  // 14. Low-altitude atmospheric cloud wisp
  {
    const g = scene.add.graphics();
    g.fillStyle(0xf4e8d1, 0.14);
    g.fillCircle(50, 40, 36);
    g.fillCircle(88, 44, 30);
    g.fillCircle(30, 48, 24);
    g.generateTexture(TEXTURES.CLOUD, 128, 84);
    g.destroy();
  }

  // 15. Flanders Wetland scrolling terrain tile (muted WWI khaki/mud/trench lines)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x3a3b2c, 1);
    g.fillRect(0, 0, 256, 256);

    // Mud patches
    g.fillStyle(0x323125, 1);
    g.fillEllipse(70, 60, 90, 54);
    g.fillEllipse(190, 180, 110, 68);

    // Puddles reflecting twilight amber
    g.fillStyle(0x4b534c, 0.55);
    g.fillEllipse(180, 72, 46, 22);
    g.fillEllipse(65, 200, 56, 26);

    // Zig-zag WWI trench line
    g.lineStyle(6, 0x26231b, 0.85);
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(64, 128);
    g.lineTo(64, 108);
    g.lineTo(128, 108);
    g.lineTo(128, 134);
    g.lineTo(192, 134);
    g.lineTo(192, 118);
    g.lineTo(256, 118);
    g.strokePath();

    // Subtle highlight on trench parapet
    g.lineStyle(2, 0x524e3b, 0.6);
    g.beginPath();
    g.moveTo(0, 124);
    g.lineTo(60, 124);
    g.lineTo(60, 104);
    g.lineTo(132, 104);
    g.strokePath();

    g.generateTexture(TEXTURES.TERRAIN_TILE, 256, 256);
    g.destroy();
  }
}
