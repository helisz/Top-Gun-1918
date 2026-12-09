# 《Top-Gun 1918》像素美术资产规格清单 (Asset Spec)

本项目内置**渐进式外部像素图覆盖机制**：你随时可以只画其中任意一张（或几张）PNG 像素图放进 `public/assets/sprites/`，并在 `public/assets/manifest.json` 中登记文件名，游戏启动时会自动以 **`FilterMode.NEAREST`（锐利无模糊）** 加载你的手绘像素图；尚未绘制的素材会自动回退使用程序化灰盒图，**零代码改动**。

---

## 1. 如何使用（画一张换一张）

1. 将画好的 PNG（透明背景，朝向见下表）放入 `public/assets/sprites/`，文件名与 **Key** 一致，例如：
   - `public/assets/sprites/player_level.png`
2. 在 `public/assets/manifest.json` 的 `overrides` 数组中添加该 Key：
   ```json
   {
     "overrides": [
       "player_level",
       "enemy_fokker",
       "terrain_wetland"
     ]
   }
   ```
3. 推送到 `main`（或本地刷新），游戏立即自动替换为你的像素图！

---

## 2. 玩家战机（协约国 · 机头朝上）

| Key | 建议尺寸 (px) | 说明 |
| :--- | :---: | :--- |
| `player_bank_l2` | `64 × 64` | 极速左倾关键帧（机翼透视收窄） |
| `player_bank_l1` | `64 × 64` | 轻微左倾关键帧 |
| `player_level` | `64 × 64` | 平飞主帧（驾驶舱中心对齐 `32, 32`） |
| `player_bank_r1` | `64 × 64` | 轻微右倾关键帧 |
| `player_bank_r2` | `64 × 64` | 极速右倾关键帧 |
| `propeller` | `24 × 8` | 机头高速旋转螺旋桨（挂点偏移 `0, -23`） |
| `shadow_plane` | `56 × 56` | 空中战机地面投影剪影（纯黑半透明） |

---

## 3. 敌方单位（同盟国 · 空中机头朝下 / 炮塔枪口朝右 `0 rad`）

| Key | 建议尺寸 (px) | 朝向与说明 |
| :--- | :---: | :--- |
| `enemy_fokker` | `48 × 48` | Fokker Dr.I 红色三翼机，机头朝下 |
| `enemy_albatros` | `56 × 56` | Albatros D.Va 狙击截击机，机头朝下 |
| `enemy_flak_base` | `56 × 56` | 88mm 高炮地面掩体底座（建议画 15% 南向立面厚度） |
| `enemy_flak_turret` | `40 × 40` | 独立旋转炮塔，**炮管默认朝正右方**，旋转中心 `20, 20` |
| `enemy_destroyer` | `48 × 72` | 海面驱逐舰船体（舰艏朝上/下均可，建议带 2.5D 立体感） |
| `enemy_uboot` | `40 × 72` | U 型潜艇上浮交战帧 |
| `enemy_uboot_sub` | `40 × 72` | U 型潜艇水下潜行半透明剪影 |
| `enemy_supply` | `64 × 60` | 奖励关金色补给运输机，机头朝下 |
| `enemy_balloon` | `48 × 48` | 城市阻塞防空气球 |
| `enemy_train_car` | `48 × 60` | 装甲列车重甲炮车车厢（可共用炮塔或内置装甲） |

---

## 4. 多部件可破坏 Boss（朝下）

| Key | 建议尺寸 (px) | 说明 |
| :--- | :---: | :--- |
| `boss_hull` | `280 × 132` | Boss 主体骨架（引擎/炮塔挂点位于左右翼与机腹） |
| `boss_part` | `44 × 44` | 可破坏独立子部件（完好状态） |
| `boss_part_wreck` | `44 × 44` | 子部件被摧毁后的焦黑冒烟残骸帧 |

---

## 5. 弹幕、道具与特效

| Key | 建议尺寸 (px) | 说明 |
| :--- | :---: | :--- |
| `bullet_player` | `8 × 16` | 玩家曳光弹（朝上） |
| `bullet_enemy` | `16 × 16` | 敌方高对比度弹幕（亮橙红核心 + 纯白外描边） |
| `bullet_sniper` | `12 × 20` | 狙击高速针弹（品红核心 + 纯白外描边） |
| `star` | `24 × 24` | 战争徽章/星星货币 |
| `rescue_pilot` | `36 × 38` | 跳伞友军飞行员 / 救生艇 |
| `powerup_overdrive` | `32 × 32` | 过载射速道具 |
| `powerup_repair` | `32 × 32` | 紧急维修扳手道具 |
| `powerup_wingman` | `32 × 32` | 僚机支援编队道具 |
| `crater` | `48 × 48` | 地面焦黑弹坑残骸 |
| `cloud` | `128 × 84` | 低空半透明云雾 |

---

## 6. 8 大地貌无缝平铺背景 (Tileable PNG)

所有背景贴图必须支持 **上下左右无缝循环平铺**，推荐尺寸 `256 × 256 px` 或 `512 × 512 px`：

| Key | 战区 | 建议色调 |
| :--- | :--- | :--- |
| `terrain_wetland` | Stage 1 佛兰德斯湿地 | 暮光琥珀金 + 泥泞橄榄褐 + 战壕 |
| `terrain_ocean` | Stage 2 多佛尔海洋 | 普鲁士蓝 + 银白海浪反光 |
| `terrain_city_marne` | Stage 3 马恩河古城（城市 1） | 暖红瓦顶 2.5D 建筑 + 石砖街区 |
| `terrain_jungle` | Stage 4 东非热带丛林 | 翡翠深绿树冠 + 河道 |
| `terrain_desert` | Stage 5 美索不达米亚沙漠 | 烈日赭石沙丘 + 中央铁轨 |
| `terrain_city_london` | Stage 6 伦敦雾都（城市 2） | 煤烟灰蓝街区 + 暖黄街灯 |
| `terrain_volcano` | Stage 7 亚平宁火山带 | 黑曜岩焦土 + 炽热熔岩裂缝 |
| `terrain_ruhr_night` | Stage 8 鲁尔工业区夜袭 | 午夜靛蓝厂房 + 高炉橘红底光 |
