# 《Top-Gun 1918》高清美术资产规范与 Nano Banana 提示词库 (4x 吉卜力水彩风)

> **确定画风**：宫崎骏 / 吉卜力《红猪》《起风了》手绘水彩水粉航空风（Studio Ghibli Watercolor & Gouache）
> **出图倍率**：统一 **`4x` 高清母版** + `FilterMode.LINEAR` 平滑抗锯齿
> **接入方式**：把做好的透明底 PNG 放进 `public/assets/sprites/<key>.png`，并在 `public/assets/manifest.json` 的 `overrides` 数组中填入对应 `key`，游戏启动时自动按逻辑尺寸无损缩放到位、零碰撞盒偏移、无需改代码。

---

## 一、全局统一画风提示词（Nano Banana Master Style Prompt）

> **用法说明**：在 Nano Banana（Gemini Image）中生成**任意单个单位/道具**时，建议每次都把下面的 **`[全局风格前缀]`** 拼在最前面，再拼上第二章中对应资产的 **`[单图提示词]`**，最后加上 **`[抠图/构图后缀]`**，即可保证 30+ 张图的光影、笔触、描边粗细、色温 100% 统一。

### 1. 全局风格前缀（中英双语，推荐直接用英文版给 Nano Banana 效果最稳）

```text
[MASTER STYLE - SPRITES]
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements.
```

### 2. 无缝背景专用全局前缀（用于 8 大战区地形贴图）

```text
[MASTER STYLE - SEAMLESS TERRAIN]
Studio Ghibli hand-painted watercolor and gouache seamless tileable top-down game background texture, inspired by Hayao Miyazaki's Porco Rosso and Nausicaa, 1918 WWI aerial landscape. Strict 90-degree orthographic top-down bird's-eye view, soft painterly watercolor washes, gentle sunlit warmth, lower contrast and slightly muted tones so bright foreground aircraft and bullets stand out clearly. Seamlessly tileable on all four edges (top-bottom and left-right wrap seamlessly), no perspective vanishing point, no clouds, no airplanes, no text, no borders.
```

### 3. Nano Banana 出图与抠图小技巧
- **为什么用纯白底 `#FFFFFF`？** AI 生图直接生成透明底偶有棋盘格假透明，生成纯白底后用一键去背工具（如 Photopea / Remove.bg / Photoshop）抠图最干净，边缘保留柔和墨线。
- **批量统一技巧**：把第一张满意的 `player_level.png` 当作 **Style Reference（参考图）** 传给 Nano Banana，再去生其他飞机和敌人，色调和笔触会几乎完全一致！
- **缩放与放入**：生成图（常见 1024×1024）按需裁剪居中并缩放到下表 **4x 推荐尺寸** 保存为透明底 PNG 即可（即使略大或略小，[`BootScene.ts`](../src/scenes/BootScene.ts) 也会按逻辑尺寸自动对齐）。

---

## 二、逐资产 4x 规格与 Nano Banana 提示词

### 1. 玩家战机（协约国 · 机头严格朝正上方 ↑）

| Key | 4x 推荐尺寸 (px) | 游戏逻辑尺寸 | 说明 |
| :--- | :---: | :---: | :--- |
| `player_level` | `256 × 256` | `64 × 64` | 平飞主帧（先画这张，作为全系列参考图） |
| `player_bank_l1` | `256 × 256` | `64 × 64` | 轻微向左滚转（左翼略压低收窄） |
| `player_bank_l2` | `256 × 256` | `64 × 64` | 极限向左翻滚（左翼明显收窄透视） |
| `player_bank_r1` | `256 × 256` | `64 × 64` | 轻微向右滚转（可由 `l1` 水平镜像微调光影） |
| `player_bank_r2` | `256 × 256` | `64 × 64` | 极限向右翻滚（可由 `l2` 水平镜像微调光影） |
| `propeller` | `96 × 32` | `24 × 8` | 高速旋转螺旋桨模糊光晕（水平横条） |
| `shadow_plane` | `224 × 224` | `56 × 56` | 战机柔和半透明深蓝灰剪影 |

- **`player_level`**
  > `[MASTER STYLE - SPRITES]` A 1918 Allied British Sopwith Camel biplane fighter facing strictly straight UP (nose pointing to 12 o'clock). Olive-drab painted canvas wings with crisp blue-white-red RAF roundels on both wingtips, warm burnished brass engine cowling at the nose, twin Vickers machine guns, tiny pilot with leather helmet and goggles in open cockpit, wooden tail fin. Symmetrical wings, flat level flight, no propeller blur attached.
- **`player_bank_l1`** *(建议附 `player_level` 作为参考图)*
  > `[MASTER STYLE - SPRITES]` The exact same olive-green 1918 Sopwith Camel biplane fighter facing strictly straight UP (nose at 12 o'clock), banking slightly 20 degrees to the LEFT: left wingtips tilted slightly lower and foreshortened by 15%, right wing catching brighter warm sunlight, slight roll perspective on fuselage.
- **`player_bank_l2`** *(附 `player_level` 参考图)*
  > `[MASTER STYLE - SPRITES]` The exact same olive-green 1918 Sopwith Camel biplane fighter facing strictly straight UP (nose at 12 o'clock), sharply banking 45 degrees to the LEFT: wings noticeably foreshortened by 30%, side of olive fuselage partially visible, dynamic aerial dodge pose.
- **`player_bank_r1` / `player_bank_r2`**
  > 可直接将 `player_bank_l1` / `player_bank_l2` 水平镜像，或把提示词中的 `LEFT` 改为 `RIGHT` 重新生成以保持左上角统一受光。
- **`propeller`**
  > `[MASTER STYLE - SPRITES]` A horizontal spinning vintage wooden biplane propeller motion-blur disc, semi-transparent warm cream-white motion streak with a tiny bronze spinner hub in the exact center, wide horizontal aspect ratio 3:1, centered on pure white background.
- **`shadow_plane`**
  > Soft semi-transparent dark slate-blue silhouette shadow of a WWI biplane facing strictly straight UP, soft feathered watercolor edges, flat solid tone, centered on pure white background.

---

### 2. 敌方单位（同盟国 · 空中机头严格朝正下方 ↓ / 炮塔枪口严格朝正右方 →）

| Key | 4x 推荐尺寸 (px) | 游戏逻辑尺寸 | 朝向约束 |
| :--- | :---: | :---: | :--- |
| `enemy_fokker` | `192 × 192` | `48 × 48` | 机头朝正下 ↓ |
| `enemy_albatros` | `224 × 224` | `56 × 56` | 机头朝正下 ↓ |
| `enemy_flak_base` | `224 × 224` | `56 × 56` | 俯视带微南向立体厚度 |
| `enemy_flak_turret` | `160 × 160` | `40 × 40` | **炮管严格朝正右 →** |
| `enemy_destroyer` | `192 × 288` | `48 × 72` | 竖长船体（舰艏朝下 ↓） |
| `enemy_uboot` | `160 × 288` | `40 × 72` | 竖长潜艇（舰艏朝下 ↓） |
| `enemy_uboot_sub` | `160 × 288` | `40 × 72` | 水下潜行剪影（舰艏朝下 ↓） |
| `enemy_supply` | `256 × 240` | `64 × 60` | 机头朝正下 ↓ |
| `enemy_balloon` | `192 × 192` | `48 × 48` | 居中俯视 |
| `enemy_train_car` | `192 × 240` | `48 × 60` | 竖长铁甲车厢 |

- **`enemy_fokker`**（红男爵三翼机）
  > `[MASTER STYLE - SPRITES]` A 1918 German Fokker Dr.I crimson-red triplane fighter facing strictly straight DOWN (nose pointing to 6 o'clock). Vivid vermilion-red canvas wings with black-and-white German Iron Cross markings on both upper wings, weathered silver rotary cowling, compact agile silhouette.
- **`enemy_albatros`**（狙击截击机）
  > `[MASTER STYLE - SPRITES]` A 1918 German Albatros D.Va sleek interceptor biplane facing strictly straight DOWN (nose pointing to 6 o'clock). Slate-blue and cream-tan camouflaged wings, varnished wooden torpedo-shaped fuselage, sharp crimson spinner nose cone, German Iron Cross markings.
- **`enemy_flak_base`**（88mm 防空炮底座）
  > `[MASTER STYLE - SPRITES]` A top-down 1918 fortified circular sandbag and weathered concrete anti-aircraft gun emplacement bunker, empty circular steel turntable ring in the center (no gun barrel), subtle warm brown earth and wooden ammo crates around the sandbag rim, slight 2.5D south-edge thickness.
- **`enemy_flak_turret`**（独立旋转炮塔）
  > `[MASTER STYLE - SPRITES]` A top-down 1918 steel 88mm anti-aircraft artillery gun turret and gun shield, with its long gun barrel pointing strictly horizontally to the RIGHT (3 o'clock). Pivot center in the exact middle of the square canvas, weathered gunmetal grey and brass bolts.
- **`enemy_destroyer`**（海面驱逐舰）
  > `[MASTER STYLE - SPRITES]` A top-down 1918 WWI German steel naval destroyer warship oriented vertically facing DOWN (bow pointing to 6 o'clock). Weathered steel-grey hull, wooden deck planking, two smokestacks, fore and aft gun turrets, delicate white watercolor sea foam wake along the bow edges.
- **`enemy_uboot`**（U 型潜艇上浮）
  > `[MASTER STYLE - SPRITES]` A top-down 1918 WWI German U-Boat submarine surfaced, oriented vertically facing DOWN (bow at 6 o'clock). Dark slate-grey riveted hull with central conning tower, small deck cannon, soft watercolor white foam outlining the surfaced hull.
- **`enemy_uboot_sub`**（U 型潜艇潜行）
  > `[MASTER STYLE - SPRITES]` A top-down submerged silhouette of a 1918 WWI U-Boat submarine oriented vertically facing DOWN, painted in soft translucent deep teal-blue watercolor wash as if seen beneath ocean water, subtle rippling edge.
- **`enemy_supply`**（金色补给运输机）
  > `[MASTER STYLE - SPRITES]` A chunky twin-engine 1918 vintage cargo transport biplane facing strictly straight DOWN (nose at 6 o'clock), painted in warm golden-ochre and cream canvas with bright gold star emblem crates strapped to its fuselage, charming Miyazaki airship-era craftsmanship.
- **`enemy_balloon`**（城市阻塞防空气球）
  > `[MASTER STYLE - SPRITES]` A top-down 1918 WWI barrage defense blimp balloon, plump warm khaki-beige fabric gasbag with stitched panels, small stabilizing tail fins, thin brass rigging bands.
- **`enemy_train_car`**（装甲列车车厢）
  > `[MASTER STYLE - SPRITES]` A top-down 1918 heavy riveted steel armored military train car oriented vertically, dark iron-grey roof plates with brass hatch bolts, central circular armored cupola turret mount, weathered soot accents.

---

### 3. 关底多部件 Boss（机头严格朝正下方 ↓）

| Key | 4x 推荐尺寸 (px) | 游戏逻辑尺寸 | 说明 |
| :--- | :---: | :---: | :--- |
| `boss_hull` | `1120 × 528` *(或 `1024 × 484`)* | `280 × 132` | 巨型重轰/飞艇主体，左右翼留出部件挂载位 |
| `boss_part` | `176 × 176` | `44 × 44` | 可破坏引擎舱/重炮塔（完好） |
| `boss_part_wreck` | `176 × 176` | `44 × 44` | 部件炸毁后的焦黑冒烟残骸 |

- **`boss_hull`**
  > `[MASTER STYLE - SPRITES]` A colossal 1918 WWI German Gotha G.V heavy twin-engine bomber boss aircraft facing strictly straight DOWN (nose pointing to 6 o'clock), wide horizontal wingspan (aspect ratio 2:1). Camouflaged lozenge-pattern ochre and olive-brown canvas wings, iron cross insignia, reinforced riveted brass fuselage spine, open bomb bay doors, majestic Miyazaki sky-fortress presence. Leave clear flat mounting spots on mid-wings and nose for modular turrets.
- **`boss_part`**
  > `[MASTER STYLE - SPRITES]` A top-down modular armored WWI aircraft engine nacelle and twin-barrel rotary brass machine-gun turret facing DOWN, riveted dark steel housing with warm glowing amber exhaust pipes, compact square silhouette.
- **`boss_part_wreck`**
  > `[MASTER STYLE - SPRITES]` A destroyed smoking wreckage version of a top-down WWI armored aircraft turret, charred black twisted metal plates, broken brass pipes, glowing tiny orange embers inside the cratered socket.

---

### 4. 弹幕、道具、救人与特效

| Key | 4x 推荐尺寸 (px) | 游戏逻辑尺寸 | 说明 |
| :--- | :---: | :---: | :--- |
| `bullet_player` | `32 × 64` | `8 × 16` | 玩家暖金色曳光弹（朝上 ↑） |
| `bullet_enemy` | `64 × 64` | `16 × 16` | 敌方高对比度亮橙红弹球 + 白描边 |
| `bullet_sniper` | `48 × 80` | `12 × 20` | 狙击高速品红针弹 + 白描边 |
| `star` | `96 × 96` | `24 × 24` | 复古黄铜五角勋章星星 |
| `rescue_pilot` | `144 × 152` | `36 × 38` | 跳伞友军飞行员（白色降落伞 + 挥手小人） |
| `powerup_overdrive` | `128 × 128` | `32 × 32` | 过载射速徽章（琥珀金 + 闪电） |
| `powerup_repair` | `128 × 128` | `32 × 32` | 紧急维修徽章（翠绿 + 扳手/十字） |
| `powerup_wingman` | `128 × 128` | `32 × 32` | 僚机支援徽章（天蓝 + 双翼徽标） |
| `crater` | `192 × 192` | `48 × 48` | 地面焦黑弹坑 |
| `cloud` | `512 × 336` | `128 × 84` | 蓬松吉卜力手绘白云（半透明边缘） |

- **`bullet_player`**
  > `[MASTER STYLE - SPRITES]` A glowing warm golden-amber vintage tracer bullet streak pointing straight UP, bright white-gold core with soft luminous watercolor flare tail, clean vertical teardrop shape.
- **`bullet_enemy`**
  > `[MASTER STYLE - SPRITES]` A high-visibility glowing vermilion-orange arcade energy orb bullet with a crisp pure white luminous inner rim and dark red outer halo, round sphere, ultra-readable against sunlit terrain.
- **`bullet_sniper`**
  > `[MASTER STYLE - SPRITES]` A sharp high-speed glowing magenta-crimson needle projectile pointing straight DOWN, bright white-pink glowing core, crisp readable silhouette.
- **`star`**
  > `[MASTER STYLE - SPRITES]` A gleaming vintage 1918 gold-brass five-pointed military medal star pickup, warm golden watercolor shine, crisp dark-brown ink outline, sparkling highlight.
- **`rescue_pilot`**
  > `[MASTER STYLE - SPRITES]` A charming top-down Studio Ghibli style rescued Allied pilot descending under a round cream-white silk parachute canopy, tiny aviator in brown leather flight jacket waving beneath the rigging lines, warm readable colors.
- **`powerup_overdrive`**
  > `[MASTER STYLE - SPRITES]` A circular vintage brass-rimmed game power-up emblem icon with a vivid amber-orange enamel center and a bold glowing cream-white lightning bolt symbol inside.
- **`powerup_repair`**
  > `[MASTER STYLE - SPRITES]` A circular vintage brass-rimmed game power-up emblem icon with a vivid emerald-green enamel center and a crisp cream-white mechanic wrench and medical cross symbol inside.
- **`powerup_wingman`**
  > `[MASTER STYLE - SPRITES]` A circular vintage brass-rimmed game power-up emblem icon with a sky-blue enamel center and twin golden-white aviation wings emblem inside.
- **`crater`**
  > `[MASTER STYLE - SPRITES]` A top-down hand-painted watercolor scorched bomb blast crater on earth, charred dark brown center with radiating muddy blast rim and tiny wood splinters, soft irregular feathered edge.
- **`cloud`**
  > `[MASTER STYLE - SPRITES]` A single fluffy Studio Ghibli cumulus cloud seen from straight above, warm sunlit cream-white top puffs with soft sky-blue lavender underside shading, airy painterly gouache brushwork, soft edges on pure white background.

---

### 5. 8 大战区无缝循环背景（推荐 `512 × 512` 或 `1024 × 1024`，无需抠图）

> 所有背景均使用 **`[MASTER STYLE - SEAMLESS TERRAIN]`** 前缀 + 下方单关提示词：

- **`terrain_wetland`**（Stage 1 佛兰德斯湿地）
  > `[MASTER STYLE - SEAMLESS TERRAIN]` Top-down 1918 Flanders countryside and muddy trenches: zigzagging earthen trenches with wooden duckboards, olive-green grass meadows, small sunlit rainwater puddles reflecting warm amber sky, winding dirt cart paths, subtle barbed-wire lines.
- **`terrain_ocean`**（Stage 2 多佛尔海洋）
  > `[MASTER STYLE - SEAMLESS TERRAIN]` Top-down Strait of Dover ocean water: rich cerulean and Prussian blue watercolor sea surface, gentle rhythmic painted wave ripples, subtle sunlit turquoise shoals and soft white seafoam streaks.
- **`terrain_city_marne`**（Stage 3 马恩河古城）
  > `[MASTER STYLE - SEAMLESS TERRAIN]` Top-down 1918 historic French riverside town along the Marne: warm terracotta red-tiled roofs, cream stone courtyards, narrow cobblestone streets, small arched stone bridges and green garden trees.
- **`terrain_jungle`**（Stage 4 东非热带丛林）
  > `[MASTER STYLE - SEAMLESS TERRAIN]` Top-down lush East African tropical jungle canopy: layered emerald and jade-green hand-painted tree crowns, a winding sunlit turquoise river cutting softly through dense foliage, dappled warm sunlight.
- **`terrain_desert`**（Stage 5 美索不达米亚沙漠）
  > `[MASTER STYLE - SEAMLESS TERRAIN]` Top-down sunlit Mesopotamian desert dunes: sweeping warm ochre and golden-sand ripples, weathered rocky outcrops, a straight vintage iron railway track running vertically down the center with wooden sleepers.
- **`terrain_city_london`**（Stage 6 伦敦雾都）
  > `[MASTER STYLE - SEAMLESS TERRAIN]` Top-down 1918 twilight foggy London city blocks: muted slate-blue Victorian slate roofs, wet cobblestone avenues, soft warm golden glowing gas streetlamps, subtle atmospheric misty blue-grey haze.
- **`terrain_volcano`**（Stage 7 亚平宁火山带）
  > `[MASTER STYLE - SEAMLESS TERRAIN]` Top-down dramatic Apennine volcanic ridge: dark charcoal-brown basalt rock terrain, glowing warm amber-orange winding magma cracks and lava rivers painted with luminous gouache highlights, rugged crags.
- **`terrain_ruhr_night`**（Stage 8 鲁尔工业区夜袭）
  > `[MASTER STYLE - SEAMLESS TERRAIN]` Top-down 1918 midnight Ruhr steelworks industrial district: deep indigo-blue nocturnal factory roofs, railway marshaling yards, warm glowing orange blast furnace vents and chimney embers lighting nearby rooftops.
