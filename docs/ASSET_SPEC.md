# 《Top-Gun 1918》高清美术资产规范与 Nano Banana 一键复制提示词库 (4x 吉卜力水彩风)

> **确定画风**：宫崎骏 / 吉卜力《红猪》《起风了》手绘水彩水粉航空风（Studio Ghibli Watercolor & Gouache）
> **出图倍率**：统一 **`4x` 高清母版** + `FilterMode.LINEAR` 平滑抗锯齿
> **使用方式**：下文**每一个资产的提示词均已拼接好完整全局风格**，直接点击代码块右上角一键复制丢进 Nano Banana 即可！生成后抠去纯白底（地形背景无需抠图），保存为 `public/assets/sprites/<key>.png` 并在 `public/assets/manifest.json` 的 `overrides` 数组中登记对应 `key`，即可零代码热替换。

---

## 小贴士（保持全套 33 张图画风 100% 统一）
1. **先生成 `player_level`**：生出第一张你最满意的绿色双翼机后，抠成透明底保存为 `player_level.png`。
2. **用 `player_level.png` 当参考图**：之后生成其他飞机、敌军、Boss 和道具时，顺手把 `player_level.png` 附在 Nano Banana 里作为 Style Reference，色调与水彩笔触会高度统一。
3. **纯白底 `#FFFFFF` 抠图**：所有单位/道具均指定纯白底无阴影，用 Photopea / Remove.bg / Photoshop 一键去背即可保留柔和墨线边缘。

---

## 一、玩家战机（协约国 · 机头严格朝正上方 ↑）

| Key | 4x 推荐尺寸 (px) | 游戏逻辑尺寸 | 说明 |
| :--- | :---: | :---: | :--- |
| `player_level` | `256 × 256` | `64 × 64` | 平飞主帧（先画这张，作为全系列参考图） |
| `player_bank_l1` | `256 × 256` | `64 × 64` | 轻微向左滚转（左翼略压低收窄） |
| `player_bank_l2` | `256 × 256` | `64 × 64` | 极限向左翻滚（左翼明显收窄透视） |
| `player_bank_r1` | `256 × 256` | `64 × 64` | 轻微向右滚转 |
| `player_bank_r2` | `256 × 256` | `64 × 64` | 极限向右翻滚 |
| `propeller` | `96 × 32` | `24 × 8` | 高速旋转螺旋桨模糊光晕（水平横条） |
| `shadow_plane` | `224 × 224` | `56 × 56` | 战机柔和半透明深蓝灰剪影 |

### `player_level`（`256 × 256`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A 1918 Allied British Sopwith Camel biplane fighter facing strictly straight UP (nose pointing to 12 o'clock). Olive-drab painted canvas wings with crisp blue-white-red RAF roundels on both wingtips, warm burnished brass engine cowling at the nose, twin Vickers machine guns, tiny pilot with leather helmet and goggles in open cockpit, wooden tail fin. Symmetrical wings, flat level flight, no propeller blur attached.
```

### `player_bank_l1`（`256 × 256`，建议附 `player_level` 为参考图）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: The exact same olive-green 1918 Sopwith Camel biplane fighter facing strictly straight UP (nose at 12 o'clock), banking slightly 20 degrees to the LEFT: left wingtips tilted slightly lower and foreshortened by 15%, right wing catching brighter warm sunlight, slight roll perspective on fuselage, blue-white-red RAF roundels on wingtips, no propeller blur attached.
```

### `player_bank_l2`（`256 × 256`，建议附 `player_level` 为参考图）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: The exact same olive-green 1918 Sopwith Camel biplane fighter facing strictly straight UP (nose at 12 o'clock), sharply banking 45 degrees to the LEFT: wings noticeably foreshortened by 30%, side of olive fuselage partially visible, dynamic aerial dodge pose, blue-white-red RAF roundels on wingtips, no propeller blur attached.
```

### `player_bank_r1`（`256 × 256`，可直接水平镜像 `l1` 或用此 Prompt 生成）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: The exact same olive-green 1918 Sopwith Camel biplane fighter facing strictly straight UP (nose at 12 o'clock), banking slightly 20 degrees to the RIGHT: right wingtips tilted slightly lower and foreshortened by 15%, left wing catching brighter warm sunlight, slight roll perspective on fuselage, blue-white-red RAF roundels on wingtips, no propeller blur attached.
```

### `player_bank_r2`（`256 × 256`，可直接水平镜像 `l2` 或用此 Prompt 生成）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: The exact same olive-green 1918 Sopwith Camel biplane fighter facing strictly straight UP (nose at 12 o'clock), sharply banking 45 degrees to the RIGHT: wings noticeably foreshortened by 30%, side of olive fuselage partially visible, dynamic aerial dodge pose, blue-white-red RAF roundels on wingtips, no propeller blur attached.
```

### `propeller`（`96 × 32`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Soft painterly watercolor brushwork, strict 90-degree top-down view, isolated on a solid pure white background (#FFFFFF) with NO cast shadow, NO text, NO watermark, NO frame. Subject: A horizontal spinning vintage wooden biplane propeller motion-blur streak, semi-transparent warm cream-white motion blur bar with a tiny burnished bronze spinner hub in the exact center, wide horizontal aspect ratio 3:1, centered in frame.
```

### `shadow_plane`（`224 × 224`）
```text
Soft semi-transparent dark slate-blue silhouette shadow of a 1918 WWI biplane facing strictly straight UP (nose at 12 o'clock), soft feathered watercolor edges, flat solid tone with no internal detail, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF), NO text, NO watermark, NO frame.
```

---

## 二、敌方单位（同盟国 · 空中机头朝正下 ↓ / 炮塔枪口朝正右 →）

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

### `enemy_fokker`（红男爵三翼机 · `192 × 192`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A 1918 German Fokker Dr.I crimson-red triplane fighter facing strictly straight DOWN (nose pointing to 6 o'clock). Vivid vermilion-red painted canvas wings with black-and-white German Iron Cross markings on both upper wings, weathered silver rotary engine cowling, compact agile silhouette.
```

### `enemy_albatros`（狙击截击机 · `224 × 224`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A 1918 German Albatros D.Va sleek interceptor biplane facing strictly straight DOWN (nose pointing to 6 o'clock). Slate-blue and cream-tan camouflaged wings, varnished wooden torpedo-shaped fuselage, sharp crimson spinner nose cone, German Iron Cross markings on upper wings.
```

### `enemy_flak_base`（88mm 高炮掩体底座 · `224 × 224`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A top-down 1918 fortified circular sandbag and weathered concrete anti-aircraft gun emplacement bunker, empty circular steel turntable ring in the exact center (NO gun barrel attached), subtle warm brown earth and tiny wooden ammo crates around the sandbag rim, slight 2.5D south-edge thickness.
```

### `enemy_flak_turret`（独立旋转炮塔 · `160 × 160`，炮管朝正右 →）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A top-down 1918 steel 88mm anti-aircraft artillery gun turret and armored gun shield, with its long gun barrel pointing strictly horizontally to the RIGHT (3 o'clock). Pivot center aligned in the exact middle of the square canvas, weathered gunmetal grey and brass bolts.
```

### `enemy_destroyer`（海面驱逐舰 · `192 × 288`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A top-down 1918 WWI German steel naval destroyer warship oriented vertically facing strictly DOWN (bow pointing to 6 o'clock). Weathered steel-grey hull, warm wooden deck planking, two smokestacks, fore and aft gun turrets, delicate white watercolor sea foam wake along the bow edges.
```

### `enemy_uboot`（U 型潜艇上浮 · `160 × 288`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A top-down 1918 WWI German U-Boat submarine surfaced, oriented vertically facing strictly DOWN (bow pointing to 6 o'clock). Dark slate-grey riveted hull with central conning tower, small deck cannon, soft watercolor white sea foam outlining the surfaced hull.
```

### `enemy_uboot_sub`（U 型潜艇水下潜行 · `160 × 288`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Soft painterly watercolor wash, strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO text, NO watermark, NO frame. Subject: A top-down submerged silhouette of a 1918 WWI U-Boat submarine oriented vertically facing strictly DOWN (bow at 6 o'clock), painted in soft translucent deep teal-blue watercolor wash as if seen beneath ocean water, subtle watery rippling edges.
```

### `enemy_supply`（金色补给运输机 · `256 × 240`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A chunky twin-engine 1918 vintage cargo transport biplane facing strictly straight DOWN (nose pointing to 6 o'clock), painted in warm golden-ochre and cream canvas with bright gold star supply crates strapped to its fuselage, charming Miyazaki airship-era craftsmanship.
```

### `enemy_balloon`（城市阻塞防空气球 · `192 × 192`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A top-down 1918 WWI barrage defense blimp balloon, plump warm khaki-beige stitched fabric gasbag, small stabilizing tail fins, thin brass rigging bands.
```

### `enemy_train_car`（装甲列车车厢 · `192 × 240`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A top-down 1918 heavy riveted steel armored military train car oriented vertically, dark iron-grey roof plates with brass hatch bolts, central circular armored cupola turret mount, weathered soot accents.
```

---

## 三、关底多部件 Boss（机头严格朝正下方 ↓）

| Key | 4x 推荐尺寸 (px) | 游戏逻辑尺寸 | 说明 |
| :--- | :---: | :---: | :--- |
| `boss_hull` | `1120 × 528` *(或 `1024 × 484`)* | `280 × 132` | 巨型重轰/空中堡垒主体，左右翼留出部件挂载位 |
| `boss_part` | `176 × 176` | `44 × 44` | 可破坏引擎舱/重炮塔（完好） |
| `boss_part_wreck` | `176 × 176` | `44 × 44` | 部件炸毁后的焦黑冒烟残骸 |

### `boss_hull`（`1120 × 528`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A colossal 1918 WWI German Gotha G.V heavy twin-engine bomber boss aircraft facing strictly straight DOWN (nose pointing to 6 o'clock), wide horizontal wingspan (aspect ratio 2:1). Camouflaged lozenge-pattern ochre and olive-brown canvas wings, German Iron Cross insignia, reinforced riveted brass fuselage spine, open bomb bay doors, majestic Miyazaki sky-fortress presence. Leave clear flat mounting spots on mid-wings and nose for modular turrets.
```

### `boss_part`（可破坏子部件 · `176 × 176`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A top-down modular armored WWI aircraft engine nacelle and twin-barrel rotary brass machine-gun turret facing DOWN (6 o'clock), riveted dark steel housing with warm glowing amber exhaust pipes, compact square silhouette.
```

### `boss_part_wreck`（子部件焦黑残骸 · `176 × 176`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork with subtle paper grain texture, consistent top-left 45-degree warm sunlight with soft warm-tinted shading. Strict 90-degree orthographic top-down bird's-eye view for a vertical 2D shoot-em-up game, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame, NO UI elements. Subject: A destroyed smoking wreckage version of a top-down WWI armored aircraft turret, charred black twisted metal plates, broken brass pipes, glowing tiny orange embers inside the cratered socket.
```

---

## 四、弹幕、道具、救人与特效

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
| `cloud` | `512 × 336` | `128 × 84` | 蓬松吉卜力手绘白云 |

### `bullet_player`（`32 × 64`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, 1918 WWI vintage aviation aesthetic, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame. Subject: A glowing warm golden-amber vintage tracer bullet streak pointing strictly straight UP (12 o'clock), bright white-gold core with soft luminous watercolor flare tail, clean vertical teardrop shape.
```

### `bullet_enemy`（`64 × 64`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, 1918 WWI vintage aviation aesthetic, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame. Subject: A high-visibility glowing vermilion-orange arcade energy orb bullet with a crisp pure white luminous inner rim and dark red outer ring, perfectly round sphere, ultra-readable against sunlit terrain.
```

### `bullet_sniper`（`48 × 80`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, 1918 WWI vintage aviation aesthetic, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame. Subject: A sharp high-speed glowing magenta-crimson needle projectile pointing strictly straight DOWN (6 o'clock), bright white-pink glowing core, crisp readable silhouette.
```

### `star`（`96 × 96`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork, strict 90-degree top-down view, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame. Subject: A gleaming vintage 1918 gold-brass five-pointed military medal star pickup, warm golden watercolor shine, crisp dark-brown ink outline, sparkling highlight.
```

### `rescue_pilot`（`144 × 152`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and The Wind Rises, 1918 WWI vintage aviation aesthetic. Warm sunlit nostalgic palette, delicate fine sepia-brown ink lineart, soft painterly watercolor brushwork, strict 90-degree top-down bird's-eye view, crisp readable silhouette, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame. Subject: A charming rescued Allied pilot descending under a round cream-white silk parachute canopy, tiny aviator in brown leather flight jacket waving beneath the rigging lines, warm readable colors.
```

### `powerup_overdrive`（`128 × 128`）
```text
Studio Ghibli hand-painted watercolor and gouache game icon sprite, 1918 WWI vintage aviation aesthetic. Delicate fine sepia-brown ink lineart, warm sunlit brushwork, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame. Subject: A circular vintage riveted brass-rimmed game power-up emblem icon with a vivid amber-orange enamel center and a bold glowing cream-white lightning bolt symbol inside.
```

### `powerup_repair`（`128 × 128`）
```text
Studio Ghibli hand-painted watercolor and gouache game icon sprite, 1918 WWI vintage aviation aesthetic. Delicate fine sepia-brown ink lineart, warm sunlit brushwork, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame. Subject: A circular vintage riveted brass-rimmed game power-up emblem icon with a vivid emerald-green enamel center and a crisp cream-white mechanic wrench and medical cross symbol inside.
```

### `powerup_wingman`（`128 × 128`）
```text
Studio Ghibli hand-painted watercolor and gouache game icon sprite, 1918 WWI vintage aviation aesthetic. Delicate fine sepia-brown ink lineart, warm sunlit brushwork, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO cast ground shadow, NO text, NO watermark, NO frame. Subject: A circular vintage riveted brass-rimmed game power-up emblem icon with a sky-blue enamel center and twin golden-white aviation wings emblem inside.
```

### `crater`（`192 × 192`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso, 1918 WWI aesthetic. Strict 90-degree orthographic top-down bird's-eye view, soft painterly watercolor brushwork, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO text, NO watermark, NO frame. Subject: A top-down scorched bomb blast crater on earth, charred dark brown center with radiating muddy blast rim and tiny wood splinters, soft irregular feathered edge.
```

### `cloud`（`512 × 336`）
```text
Studio Ghibli hand-painted watercolor and gouache game sprite, inspired by Hayao Miyazaki's Porco Rosso and Laputa. Strict 90-degree top-down view, centered in frame with generous clean margin, isolated on a solid pure white background (#FFFFFF) with NO text, NO watermark, NO frame. Subject: A single fluffy Studio Ghibli cumulus cloud seen from straight above, warm sunlit cream-white top puffs with soft sky-blue lavender underside shading, airy painterly gouache brushwork, soft feathered edges.
```

---

## 五、8 大战区无缝循环背景（推荐 `512 × 512` 或 `1024 × 1024`，无需抠图）

### `terrain_wetland`（Stage 1 佛兰德斯湿地）
```text
Studio Ghibli hand-painted watercolor and gouache seamless tileable top-down game background texture, inspired by Hayao Miyazaki's Porco Rosso and Nausicaa, 1918 WWI aerial landscape. Strict 90-degree orthographic top-down bird's-eye view, soft painterly watercolor washes, gentle sunlit warmth, lower contrast and slightly muted tones so bright foreground aircraft and bullets stand out clearly. Seamlessly tileable on all four edges (top-bottom and left-right wrap seamlessly), no perspective vanishing point, no clouds, no airplanes, no text, no borders. Subject: 1918 Flanders countryside and muddy trenches: zigzagging earthen trenches with wooden duckboards, olive-green grass meadows, small sunlit rainwater puddles reflecting warm amber sky, winding dirt cart paths, subtle barbed-wire lines.
```

### `terrain_ocean`（Stage 2 多佛尔海洋）
```text
Studio Ghibli hand-painted watercolor and gouache seamless tileable top-down game background texture, inspired by Hayao Miyazaki's Porco Rosso and Nausicaa, 1918 WWI aerial landscape. Strict 90-degree orthographic top-down bird's-eye view, soft painterly watercolor washes, gentle sunlit warmth, lower contrast and slightly muted tones so bright foreground aircraft and bullets stand out clearly. Seamlessly tileable on all four edges (top-bottom and left-right wrap seamlessly), no perspective vanishing point, no clouds, no airplanes, no text, no borders. Subject: Strait of Dover ocean water: rich cerulean and Prussian blue watercolor sea surface, gentle rhythmic painted wave ripples, subtle sunlit turquoise shoals and soft white seafoam streaks.
```

### `terrain_city_marne`（Stage 3 马恩河古城）
```text
Studio Ghibli hand-painted watercolor and gouache seamless tileable top-down game background texture, inspired by Hayao Miyazaki's Porco Rosso and Kiki's Delivery Service, 1918 WWI aerial landscape. Strict 90-degree orthographic top-down bird's-eye view, soft painterly watercolor washes, gentle sunlit warmth, lower contrast and slightly muted tones so bright foreground aircraft and bullets stand out clearly. Seamlessly tileable on all four edges (top-bottom and left-right wrap seamlessly), no perspective vanishing point, no clouds, no airplanes, no text, no borders. Subject: 1918 historic French riverside town along the Marne: warm terracotta red-tiled roofs, cream stone courtyards, narrow cobblestone streets, small arched stone bridges and green garden trees.
```

### `terrain_jungle`（Stage 4 东非热带丛林）
```text
Studio Ghibli hand-painted watercolor and gouache seamless tileable top-down game background texture, inspired by Hayao Miyazaki's Nausicaa and Princess Mononoke, 1918 WWI aerial landscape. Strict 90-degree orthographic top-down bird's-eye view, soft painterly watercolor washes, gentle sunlit warmth, lower contrast and slightly muted tones so bright foreground aircraft and bullets stand out clearly. Seamlessly tileable on all four edges (top-bottom and left-right wrap seamlessly), no perspective vanishing point, no clouds, no airplanes, no text, no borders. Subject: Lush East African tropical jungle canopy: layered emerald and jade-green hand-painted tree crowns, a winding sunlit turquoise river cutting softly through dense foliage, dappled warm sunlight.
```

### `terrain_desert`（Stage 5 美索不达米亚沙漠）
```text
Studio Ghibli hand-painted watercolor and gouache seamless tileable top-down game background texture, inspired by Hayao Miyazaki's Porco Rosso and Nausicaa, 1918 WWI aerial landscape. Strict 90-degree orthographic top-down bird's-eye view, soft painterly watercolor washes, gentle sunlit warmth, lower contrast and slightly muted tones so bright foreground aircraft and bullets stand out clearly. Seamlessly tileable on all four edges (top-bottom and left-right wrap seamlessly), no perspective vanishing point, no clouds, no airplanes, no text, no borders. Subject: Sunlit Mesopotamian desert dunes: sweeping warm ochre and golden-sand ripples, weathered rocky outcrops, a straight vintage iron railway track running vertically down the center with wooden sleepers.
```

### `terrain_city_london`（Stage 6 伦敦雾都）
```text
Studio Ghibli hand-painted watercolor and gouache seamless tileable top-down game background texture, inspired by Hayao Miyazaki's Howl's Moving Castle, 1918 WWI aerial landscape. Strict 90-degree orthographic top-down bird's-eye view, soft painterly watercolor washes, lower contrast and slightly muted tones so bright foreground aircraft and bullets stand out clearly. Seamlessly tileable on all four edges (top-bottom and left-right wrap seamlessly), no perspective vanishing point, no clouds, no airplanes, no text, no borders. Subject: 1918 twilight foggy London city blocks: muted slate-blue Victorian slate roofs, wet cobblestone avenues, soft warm golden glowing gas streetlamps, subtle atmospheric misty blue-grey haze.
```

### `terrain_volcano`（Stage 7 亚平宁火山带）
```text
Studio Ghibli hand-painted watercolor and gouache seamless tileable top-down game background texture, inspired by Hayao Miyazaki's Laputa and Nausicaa, 1918 WWI aerial landscape. Strict 90-degree orthographic top-down bird's-eye view, soft painterly watercolor washes, lower contrast and slightly muted tones so bright foreground aircraft and bullets stand out clearly. Seamlessly tileable on all four edges (top-bottom and left-right wrap seamlessly), no perspective vanishing point, no clouds, no airplanes, no text, no borders. Subject: Dramatic Apennine volcanic ridge: dark charcoal-brown basalt rock terrain, glowing warm amber-orange winding magma cracks and lava rivers painted with luminous gouache highlights, rugged crags.
```

### `terrain_ruhr_night`（Stage 8 鲁尔工业区夜袭）
```text
Studio Ghibli hand-painted watercolor and gouache seamless tileable top-down game background texture, inspired by Hayao Miyazaki's Howl's Moving Castle and Porco Rosso, 1918 WWI aerial landscape. Strict 90-degree orthographic top-down bird's-eye view, soft painterly watercolor washes, lower contrast and slightly muted tones so bright foreground aircraft and bullets stand out clearly. Seamlessly tileable on all four edges (top-bottom and left-right wrap seamlessly), no perspective vanishing point, no clouds, no airplanes, no text, no borders. Subject: 1918 midnight Ruhr steelworks industrial district: deep indigo-blue nocturnal factory roofs, railway marshaling yards, warm glowing orange blast furnace vents and chimney embers lighting nearby rooftops.
```
