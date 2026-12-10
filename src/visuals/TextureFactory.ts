import Phaser from 'phaser';

export const TEXTURES = {
  PLAYER_BANK_L2: 'player_bank_l2',
  PLAYER_BANK_L1: 'player_bank_l1',
  PLAYER_LEVEL: 'player_level',
  PLAYER_BANK_R1: 'player_bank_r1',
  PLAYER_BANK_R2: 'player_bank_r2',
  SPAD_BANK_L2: 'spad_bank_l2',
  SPAD_BANK_L1: 'spad_bank_l1',
  SPAD_LEVEL: 'spad_level',
  SPAD_BANK_R1: 'spad_bank_r1',
  SPAD_BANK_R2: 'spad_bank_r2',
  BRISTOL_BANK_L2: 'bristol_bank_l2',
  BRISTOL_BANK_L1: 'bristol_bank_l1',
  BRISTOL_LEVEL: 'bristol_level',
  BRISTOL_BANK_R1: 'bristol_bank_r1',
  BRISTOL_BANK_R2: 'bristol_bank_r2',
  PROPELLER: 'propeller',
  SHADOW_PLANE: 'shadow_plane',
  ENEMY_FOKKER: 'enemy_fokker',
  ENEMY_ALBATROS: 'enemy_albatros',
  ENEMY_FLAK_BASE: 'enemy_flak_base',
  ENEMY_FLAK_TURRET: 'enemy_flak_turret',
  ENEMY_DESTROYER: 'enemy_destroyer',
  ENEMY_UBOOT: 'enemy_uboot',
  ENEMY_UBOOT_SUB: 'enemy_uboot_sub',
  ENEMY_SUPPLY: 'enemy_supply',
  ENEMY_BALLOON: 'enemy_balloon',
  ENEMY_TRAIN_CAR: 'enemy_train_car',
  BOSS_HULL: 'boss_hull',
  BOSS_HULL_DREADNOUGHT: 'boss_hull_dreadnought',
  BOSS_HULL_TRAIN: 'boss_hull_train',
  BOSS_HULL_GUNBOAT: 'boss_hull_gunboat',
  BOSS_HULL_TWIN_ZEPPELIN: 'boss_hull_twin_zeppelin',
  BOSS_HULL_FURNACE: 'boss_hull_furnace',
  BOSS_HULL_SUPER_ZEPPELIN: 'boss_hull_super_zeppelin',
  BOSS_PART: 'boss_part',
  BOSS_PART_WRECK: 'boss_part_wreck',
  RESCUE_PILOT: 'rescue_pilot',
  POWERUP_OVERDRIVE: 'powerup_overdrive',
  POWERUP_REPAIR: 'powerup_repair',
  POWERUP_WINGMAN: 'powerup_wingman',
  BULLET_PLAYER: 'bullet_player',
  BULLET_ENEMY: 'bullet_enemy',
  BULLET_SNIPER: 'bullet_sniper',
  STAR: 'star',
  PARTICLE_SPARK: 'particle_spark',
  PARTICLE_SMOKE: 'particle_smoke',
  PARTICLE_GLOW: 'particle_glow',
  CRATER: 'crater',
  CLOUD: 'cloud',
  CLOUD_2: 'cloud_2',
  CLOUD_3: 'cloud_3',
  CLOUD_4: 'cloud_4',
  CLOUD_5: 'cloud_5',
  TERRAIN_TILE: 'terrain_wetland',
} as const;

export const CLOUD_TEXTURE_KEYS: readonly string[] = [
  TEXTURES.CLOUD,
  TEXTURES.CLOUD_2,
  TEXTURES.CLOUD_3,
  TEXTURES.CLOUD_4,
  TEXTURES.CLOUD_5,
];

/** Logical gameplay display sizes (px) used to auto-fit 4x HD external PNG overrides cleanly. */
export const TEXTURE_LOGICAL_SIZE: Record<string, [number, number]> = {
  player_bank_l2: [66, 66],
  player_bank_l1: [66, 66],
  player_level: [66, 66],
  player_bank_r1: [66, 66],
  player_bank_r2: [66, 66],
  spad_bank_l2: [66, 66],
  spad_bank_l1: [66, 66],
  spad_level: [66, 66],
  spad_bank_r1: [66, 66],
  spad_bank_r2: [66, 66],
  bristol_bank_l2: [70, 70],
  bristol_bank_l1: [70, 70],
  bristol_level: [70, 70],
  bristol_bank_r1: [70, 70],
  bristol_bank_r2: [70, 70],
  propeller: [26, 9],
  shadow_plane: [58, 58],
  enemy_fokker: [50, 50],
  enemy_albatros: [58, 58],
  enemy_flak_base: [54, 54],
  enemy_flak_turret: [42, 42],
  enemy_destroyer: [104, 156],
  enemy_uboot: [88, 152],
  enemy_uboot_sub: [88, 152],
  enemy_supply: [70, 65],
  enemy_balloon: [52, 52],
  enemy_train_car: [52, 66],
  boss_hull: [520, 246],
  boss_hull_dreadnought: [520, 246],
  boss_hull_train: [520, 246],
  boss_hull_gunboat: [520, 246],
  boss_hull_twin_zeppelin: [520, 246],
  boss_hull_furnace: [520, 246],
  boss_hull_super_zeppelin: [520, 246],
  boss_part: [78, 78],
  boss_part_wreck: [78, 78],
  rescue_pilot: [36, 38],
  powerup_overdrive: [32, 32],
  powerup_repair: [32, 32],
  powerup_wingman: [32, 32],
  bullet_player: [8, 16],
  bullet_enemy: [16, 16],
  bullet_sniper: [12, 20],
  star: [12, 12],
  particle_spark: [16, 16],
  particle_smoke: [24, 24],
  particle_glow: [24, 24],
  crater: [48, 48],
  cloud: [148, 96],
  cloud_2: [240, 150],
  cloud_3: [236, 158],
  cloud_4: [228, 160],
  cloud_5: [244, 156],
};

/**
 * Returns the base display scale factor for a texture so 4x HD PNGs (e.g. 256x256)
 * render at their exact logical gameplay size (e.g. 64x64 -> scale 0.25) with full Retina clarity.
 */
export function getTextureBaseScale(scene: Phaser.Scene, key: string): number {
  if (key.startsWith('terrain_')) {
    if (!scene.textures.exists(key)) return 1;
    const src = scene.textures.get(key).getSourceImage() as { width?: number } | null;
    return src?.width && src.width > 0 ? 256 / src.width : 1;
  }
  const logical = TEXTURE_LOGICAL_SIZE[key];
  if (!logical || !scene.textures.exists(key)) return 1;
  const src = scene.textures.get(key).getSourceImage() as { width?: number } | null;
  return src?.width && src.width > 0 ? logical[0] / src.width : 1;
}

/**
 * Generates crisp procedural greybox/pixel textures at boot for any key not overridden by external PNGs.
 */
export function generateProceduralTextures(scene: Phaser.Scene): void {
  const needs = (key: string): boolean => !scene.textures.exists(key);
  const gen = (g: Phaser.GameObjects.Graphics, key: string, w: number, h: number): void => {
    if (needs(key)) {
      g.generateTexture(key, w, h);
      if (scene.textures.exists(key)) {
        scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
    }
    g.destroy();
  };

  // 1. Player Sopwith Camel — 5 banking keyframes (-2, -1, 0, +1, +2)
  const bankConfigs: Array<{ key: string; wingScaleX: number; tiltOffset: number }> = [
    { key: TEXTURES.PLAYER_BANK_L2, wingScaleX: 0.72, tiltOffset: -4 },
    { key: TEXTURES.PLAYER_BANK_L1, wingScaleX: 0.86, tiltOffset: -2 },
    { key: TEXTURES.PLAYER_LEVEL, wingScaleX: 1.0, tiltOffset: 0 },
    { key: TEXTURES.PLAYER_BANK_R1, wingScaleX: 0.86, tiltOffset: 2 },
    { key: TEXTURES.PLAYER_BANK_R2, wingScaleX: 0.72, tiltOffset: 4 },
  ];

  for (const cfg of bankConfigs) {
    if (!needs(cfg.key)) continue;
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

    gen(g, cfg.key, 64, 64);
  }

  // 2. Spinning propeller blur
  {
    const g = scene.add.graphics();
    g.fillStyle(0xe6dec8, 0.75);
    g.fillRect(2, 3, 20, 2);
    g.fillStyle(0x3a3228, 1);
    g.fillCircle(12, 4, 2);
    gen(g, TEXTURES.PROPELLER, 24, 8);
  }

  // 3. Altitude shadow
  {
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.35);
    g.fillRect(6, 18, 44, 12);
    g.fillRect(23, 8, 10, 36);
    g.fillRect(18, 38, 20, 6);
    gen(g, TEXTURES.SHADOW_PLANE, 56, 56);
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
    gen(g, TEXTURES.ENEMY_FOKKER, 48, 48);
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
    gen(g, TEXTURES.ENEMY_ALBATROS, 56, 56);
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
    gen(g, TEXTURES.ENEMY_FLAK_BASE, 56, 56);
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
    gen(g, TEXTURES.ENEMY_FLAK_TURRET, 40, 40);
  }

  // 8. Player tracer bullet (crisp warm gold)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xfff3b0, 1);
    g.fillRoundedRect(2, 0, 4, 16, 2);
    g.fillStyle(0xffa62b, 0.85);
    g.fillRoundedRect(1, 4, 6, 12, 2);
    gen(g, TEXTURES.BULLET_PLAYER, 8, 16);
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
    gen(g, TEXTURES.BULLET_ENEMY, 16, 16);
  }

  // 10. Sniper bullet (bright magenta-white needle)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(2, 0, 8, 20, 4);
    g.fillStyle(0xff1e78, 1);
    g.fillRoundedRect(4, 2, 4, 16, 2);
    gen(g, TEXTURES.BULLET_SNIPER, 12, 20);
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
    gen(g, TEXTURES.STAR, 24, 24);
  }

  // 12. Particles (Spark, Smoke, Additive Glow)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 5, 5);
    gen(g, TEXTURES.PARTICLE_SPARK, 5, 5);
  }
  {
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 0.75);
    g.fillCircle(10, 10, 9);
    gen(g, TEXTURES.PARTICLE_SMOKE, 20, 20);
  }
  {
    const g = scene.add.graphics();
    g.fillStyle(0xffaa33, 0.35);
    g.fillCircle(16, 16, 15);
    g.fillStyle(0xffe8a3, 0.7);
    g.fillCircle(16, 16, 7);
    gen(g, TEXTURES.PARTICLE_GLOW, 32, 32);
  }

  // 13. Scorched ground crater
  {
    const g = scene.add.graphics();
    g.fillStyle(0x1f1b16, 0.7);
    g.fillCircle(24, 24, 18);
    g.fillStyle(0x383026, 0.6);
    g.fillCircle(24, 24, 11);
    gen(g, TEXTURES.CRATER, 48, 48);
  }

  // 14. Low-altitude atmospheric cloud wisp
  {
    const g = scene.add.graphics();
    g.fillStyle(0xf4e8d1, 0.14);
    g.fillCircle(50, 40, 36);
    g.fillCircle(88, 44, 30);
    g.fillCircle(30, 48, 24);
    gen(g, TEXTURES.CLOUD, 128, 84);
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

    gen(g, TEXTURES.TERRAIN_TILE, 256, 256);
  }

  // 16. Naval Destroyer (medium armor, 2.5D hull)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x90e0ef, 0.28);
    g.fillEllipse(24, 52, 22, 34);
    g.fillStyle(0x3a4652, 1);
    g.fillPoints([
      { x: 24, y: 6 },
      { x: 35, y: 24 },
      { x: 34, y: 60 },
      { x: 14, y: 60 },
      { x: 13, y: 24 },
    ], true);
    g.fillStyle(0x5c6b78, 1);
    g.fillRect(17, 22, 14, 24);
    g.fillStyle(0x232a30, 1);
    g.fillCircle(24, 30, 5);
    gen(g, TEXTURES.ENEMY_DESTROYER, 48, 72);
  }

  // 17. U-Boot (Surfaced & Submerged silhouette)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xcaf0f8, 0.3);
    g.fillEllipse(20, 36, 20, 56);
    g.fillStyle(0x2d3a40, 1);
    g.fillRoundedRect(13, 8, 14, 54, 7);
    g.fillStyle(0x4f6069, 1);
    g.fillRoundedRect(16, 24, 8, 18, 3);
    g.fillStyle(0xe8b931, 1);
    g.fillCircle(20, 32, 2.5);
    gen(g, TEXTURES.ENEMY_UBOOT, 40, 72);
  }
  {
    const g = scene.add.graphics();
    g.fillStyle(0x0b1f2e, 0.45);
    g.fillRoundedRect(13, 8, 14, 54, 7);
    g.fillStyle(0x90e0ef, 0.55);
    g.fillCircle(20, 32, 3);
    gen(g, TEXTURES.ENEMY_UBOOT_SUB, 40, 72);
  }

  // 18. Bonus Supply Transport Plane (golden-cream cargo plane)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xd9a05b, 1);
    g.fillRect(6, 20, 52, 14);
    g.fillStyle(0xf4d58d, 1);
    g.fillRoundedRect(24, 6, 16, 48, 5);
    g.lineStyle(2, 0x5c3d1e, 1);
    g.strokeRect(6, 20, 52, 14);
    g.fillStyle(0xffb703, 1);
    g.fillCircle(32, 27, 6);
    gen(g, TEXTURES.ENEMY_SUPPLY, 64, 60);
  }

  // 19. Multi-Part Boss Hull + Destructible Turret/Engine Part + Wreck
  {
    const g = scene.add.graphics();
    // Wingspan
    g.fillStyle(0x4a3b38, 1);
    g.fillRoundedRect(10, 36, 260, 48, 8);
    g.lineStyle(2, 0x1f1918, 1);
    g.strokeRoundedRect(10, 36, 260, 48, 8);
    // Central fuselage
    g.fillStyle(0x5c4a46, 1);
    g.fillRoundedRect(114, 8, 52, 114, 14);
    g.lineStyle(2, 0x1f1918, 1);
    g.strokeRoundedRect(114, 8, 52, 114, 14);
    // Iron cross insignia
    g.fillStyle(0xf2efe9, 1);
    g.fillRect(131, 46, 18, 18);
    g.fillStyle(0x1b1b1b, 1);
    g.fillRect(137, 46, 6, 18);
    g.fillRect(131, 52, 18, 6);
    gen(g, TEXTURES.BOSS_HULL, 280, 132);
  }
  {
    const g = scene.add.graphics();
    g.fillStyle(0x8d4a3a, 1);
    g.fillRoundedRect(4, 4, 36, 36, 6);
    g.lineStyle(2, 0xffd166, 0.9);
    g.strokeRoundedRect(4, 4, 36, 36, 6);
    g.fillStyle(0x2b2826, 1);
    g.fillCircle(22, 22, 10);
    g.fillStyle(0xff595e, 1);
    g.fillCircle(22, 22, 4);
    gen(g, TEXTURES.BOSS_PART, 44, 44);
  }
  {
    const g = scene.add.graphics();
    g.fillStyle(0x1f1d1c, 0.9);
    g.fillRoundedRect(4, 4, 36, 36, 6);
    g.lineStyle(2, 0x4a4442, 1);
    g.strokeRoundedRect(4, 4, 36, 36, 6);
    g.fillStyle(0x0d0c0c, 1);
    g.fillCircle(22, 22, 11);
    gen(g, TEXTURES.BOSS_PART_WRECK, 44, 44);
  }

  // 20. Allied Rescue Pilot (white parachute + waving pilot + flare)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xf8f9fa, 1);
    g.fillEllipse(18, 12, 28, 16);
    g.lineStyle(1, 0xadb5bd, 1);
    g.lineBetween(7, 16, 18, 28);
    g.lineBetween(29, 16, 18, 28);
    g.fillStyle(0x52b788, 1);
    g.fillCircle(18, 29, 5);
    g.fillStyle(0xffd166, 1);
    g.fillCircle(18, 29, 2);
    gen(g, TEXTURES.RESCUE_PILOT, 36, 38);
  }

  // 21. In-Run Power-Ups (Overdrive & Repair)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xff9f1c, 1);
    g.fillRoundedRect(2, 2, 28, 28, 6);
    g.lineStyle(2, 0xffffff, 1);
    g.strokeRoundedRect(2, 2, 28, 28, 6);
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(16, 6, 9, 17, 16, 17);
    g.fillTriangle(16, 26, 23, 15, 16, 15);
    gen(g, TEXTURES.POWERUP_OVERDRIVE, 32, 32);
  }
  {
    const g = scene.add.graphics();
    g.fillStyle(0x2a9d8f, 1);
    g.fillRoundedRect(2, 2, 28, 28, 6);
    g.lineStyle(2, 0xffffff, 1);
    g.strokeRoundedRect(2, 2, 28, 28, 6);
    g.fillStyle(0xffffff, 1);
    g.fillRect(13, 7, 6, 18);
    g.fillRect(7, 13, 18, 6);
    gen(g, TEXTURES.POWERUP_REPAIR, 32, 32);
  }
  {
    const g = scene.add.graphics();
    g.fillStyle(0x2d6a9f, 1);
    g.fillRoundedRect(2, 2, 28, 28, 6);
    g.lineStyle(2, 0xffd166, 1);
    g.strokeRoundedRect(2, 2, 28, 28, 6);
    // Twin chevron wings
    g.fillStyle(0xfff4d4, 1);
    g.fillTriangle(11, 8, 6, 22, 14, 18);
    g.fillTriangle(21, 8, 26, 22, 18, 18);
    gen(g, TEXTURES.POWERUP_WINGMAN, 32, 32);
  }

  // 22. Remaining 7 Biome Terrain Tiles (256x256 seamless-ish patterns)
  // Ocean (Strait of Dover)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x16324f, 1);
    g.fillRect(0, 0, 256, 256);
    g.lineStyle(2, 0x2a567a, 0.7);
    for (let y = 16; y < 256; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(64, y + 6);
      g.lineTo(128, y - 4);
      g.lineTo(192, y + 6);
      g.lineTo(256, y);
      g.strokePath();
    }
    g.fillStyle(0x8ecae6, 0.22);
    g.fillRect(40, 50, 26, 3);
    g.fillRect(170, 140, 32, 3);
    g.fillRect(95, 210, 22, 3);
    gen(g, 'terrain_ocean', 256, 256);
  }

  // City 1: Marne Historic Town (2.5D rooftops + stone streets + river)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x524c44, 1);
    g.fillRect(0, 0, 256, 256);
    // Cobblestone road
    g.fillStyle(0x6b6459, 1);
    g.fillRect(108, 0, 40, 256);
    g.fillRect(0, 114, 256, 28);
    // 2.5D Terracotta rooftops with south-facing wall & drop shadow
    const blocks = [
      { x: 16, y: 18, w: 74, h: 72 },
      { x: 166, y: 20, w: 72, h: 70 },
      { x: 18, y: 160, w: 72, h: 76 },
      { x: 164, y: 162, w: 74, h: 72 },
    ];
    for (const b of blocks) {
      g.fillStyle(0x1f1b18, 0.38);
      g.fillRect(b.x + 8, b.y + 10, b.w, b.h);
      g.fillStyle(0x4d3a31, 1);
      g.fillRect(b.x, b.y + 10, b.w, b.h - 4);
      g.fillStyle(0x8f4c38, 1);
      g.fillRect(b.x, b.y, b.w, b.h - 10);
      g.lineStyle(1, 0x3b261e, 0.8);
      g.strokeRect(b.x, b.y, b.w, b.h - 10);
    }
    gen(g, 'terrain_city_marne', 256, 256);
  }

  // Jungle (East Africa canopy + winding river)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x1d3b26, 1);
    g.fillRect(0, 0, 256, 256);
    g.fillStyle(0x285943, 0.8);
    g.fillRect(96, 0, 56, 256);
    const trees = [
      [34, 40, 34], [76, 86, 28], [210, 56, 36], [190, 150, 32], [44, 190, 36], [220, 220, 28],
    ];
    for (const [tx, ty, tr] of trees) {
      g.fillStyle(0x0e2115, 0.55);
      g.fillCircle(tx + 8, ty + 10, tr);
      g.fillStyle(0x2d6a4f, 1);
      g.fillCircle(tx, ty, tr);
      g.fillStyle(0x40916c, 0.75);
      g.fillCircle(tx - 6, ty - 6, tr * 0.55);
    }
    gen(g, 'terrain_jungle', 256, 256);
  }

  // Desert (Mesopotamia dunes + railway tracks)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x8c6d46, 1);
    g.fillRect(0, 0, 256, 256);
    g.fillStyle(0x785b38, 0.85);
    g.fillEllipse(60, 70, 140, 50);
    g.fillEllipse(200, 190, 150, 55);
    // Railway track
    g.fillStyle(0x3a2e22, 1);
    g.fillRect(118, 0, 4, 256);
    g.fillRect(136, 0, 4, 256);
    g.fillStyle(0x4f3f2f, 1);
    for (let y = 0; y < 256; y += 16) {
      g.fillRect(112, y, 34, 4);
    }
    gen(g, 'terrain_desert', 256, 256);
  }

  // City 2: Foggy London (dark slate blocks + warm yellow streetlamps)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x232a32, 1);
    g.fillRect(0, 0, 256, 256);
    g.fillStyle(0x2f3742, 1);
    g.fillRect(110, 0, 36, 256);
    g.fillRect(0, 118, 256, 26);
    const bldgs = [
      [14, 16, 80, 82], [162, 18, 80, 78], [16, 162, 78, 76], [162, 160, 80, 78],
    ];
    for (const [bx, by, bw, bh] of bldgs) {
      g.fillStyle(0x11151a, 0.5);
      g.fillRect(bx + 7, by + 9, bw, bh);
      g.fillStyle(0x37414f, 1);
      g.fillRect(bx, by, bw, bh - 8);
      g.lineStyle(1, 0x1a2028, 1);
      g.strokeRect(bx, by, bw, bh - 8);
    }
    // Warm streetlamp pools
    const lamps = [[104, 108], [152, 108], [104, 152], [152, 152]];
    for (const [lx, ly] of lamps) {
      g.fillStyle(0xffd166, 0.22);
      g.fillCircle(lx, ly, 14);
      g.fillStyle(0xfff3b0, 0.85);
      g.fillCircle(lx, ly, 3);
    }
    gen(g, 'terrain_city_london', 256, 256);
  }

  // Volcano (Obsidian rock + glowing magma cracks)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x261e1c, 1);
    g.fillRect(0, 0, 256, 256);
    g.fillStyle(0x362a27, 1);
    g.fillEllipse(80, 90, 110, 70);
    g.fillEllipse(190, 200, 120, 80);
    g.lineStyle(5, 0xd9480f, 0.85);
    g.beginPath();
    g.moveTo(0, 64);
    g.lineTo(80, 96);
    g.lineTo(150, 56);
    g.lineTo(256, 120);
    g.strokePath();
    g.lineStyle(2, 0xffd166, 0.9);
    g.beginPath();
    g.moveTo(0, 64);
    g.lineTo(80, 96);
    g.lineTo(150, 56);
    g.lineTo(256, 120);
    g.strokePath();
    gen(g, 'terrain_volcano', 256, 256);
  }

  // Ruhr Industrial Night Raid (midnight indigo + blast furnace glow)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x131624, 1);
    g.fillRect(0, 0, 256, 256);
    g.fillStyle(0x1f2438, 1);
    g.fillRect(20, 24, 90, 70);
    g.fillRect(150, 130, 86, 94);
    // Furnace orange glow vents
    g.fillStyle(0xe85d04, 0.45);
    g.fillCircle(65, 58, 22);
    g.fillCircle(192, 176, 26);
    g.fillStyle(0xffba08, 0.8);
    g.fillCircle(65, 58, 8);
    g.fillCircle(192, 176, 10);
    gen(g, 'terrain_ruhr_night', 256, 256);
  }

  // 23. City Barrage Balloon (floating obstacle with steel cable shadow)
  {
    const g = scene.add.graphics();
    g.fillStyle(0xb5b8bd, 1);
    g.fillEllipse(24, 24, 34, 42);
    g.fillStyle(0xd9dde3, 0.7);
    g.fillEllipse(20, 18, 16, 22);
    g.lineStyle(2, 0x495057, 1);
    g.strokeEllipse(24, 24, 34, 42);
    g.fillStyle(0x6c757d, 1);
    g.fillTriangle(12, 38, 24, 46, 36, 38);
    gen(g, TEXTURES.ENEMY_BALLOON, 48, 48);
  }

  // 24. Armored Train Car (heavy steel 2.5D railcar)
  {
    const g = scene.add.graphics();
    g.fillStyle(0x1b1a18, 0.45);
    g.fillRect(10, 8, 34, 52);
    g.fillStyle(0x3a3d40, 1);
    g.fillRoundedRect(8, 4, 32, 52, 4);
    g.fillStyle(0x565b61, 1);
    g.fillRect(11, 8, 26, 42);
    g.lineStyle(2, 0x202224, 1);
    g.strokeRoundedRect(8, 4, 32, 52, 4);
    g.fillStyle(0x2b2d30, 1);
    g.fillCircle(24, 28, 9);
    gen(g, TEXTURES.ENEMY_TRAIN_CAR, 48, 60);
  }
}

