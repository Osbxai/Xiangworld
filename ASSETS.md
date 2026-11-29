# 素材清单（ASSETS）

所有 3D 模型与纹理均来自 Poly Haven（https://polyhaven.com），授权 **CC0（公有领域）**，可自由用于游戏。
下载脚本：`scripts/ph_download.py`（ Poly Haven 官方 API + dl.polyhaven.org CDN）。

## 模型（public/models/<name>/<name>.gltf + bin + textures/）

| 资产 | 用途 | 备注 |
|---|---|---|
| jacaranda_tree | 庭院大树 + 远景树（2k 贴图） | 树冠投影形成斑驳树影 |
| island_tree_01 / 02 | 远景树林 | |
| fir_tree_01 / pine_tree_01 | 远景针叶树 | |
| tree_small_02 | 中景小树 | |
| shrub_01..04 | 庭院与野外灌木 | |
| fern_02, celandine_01, dandelion_01 | 林下花草 | |
| tree_stump_01 | 树桩点缀 | |
| wooden_picnic_table | 庭院野餐桌 | |
| outdoor_table_chair_set_01 | 庭院藤编桌椅 | |
| wine_barrel_01 | 木酒桶 | barrel_03 为蓝色塑料桶，风格不符已弃用 |
| wooden_crate_01 | 木箱 | |
| wooden_lantern_01 | 庭院灯 | |
| planter_pot_clay | 陶土花盆 | |
| potted_plant_01 / 02 / 04 | 盆栽 | |
| ceramic_pot, wooden_bucket_01, wooden_broom, wooden_ladder | 生活道具 | |
| dining_table, dining_chair_02, painted_wooden_chair_01, painted_wooden_nightstand, painted_wooden_table, wooden_bookshelf_worn, Rockingchair_01, antique_ceramic_vase_01, lantern_chandelier_01, wooden_stool_01 | **阶段三室内家具预备**（已下载未上场） | |

## 纹理（public/assets/tex/）

| 纹理 | 用途 | 来源 |
|---|---|---|
| white_plaster_rough_01_* | 外墙/内墙灰泥（×>1 暖白色调提亮为奶油白） | Poly Haven (CC0) |
| yellow_plaster_* / white_plaster_02_* | 备用墙面纹理（偏灰未启用） | Poly Haven (CC0) |
| wood_floor_worn_* | 木地板、门窗框木料 | Poly Haven (CC0) |
| clay_roof_tiles_* | 陶土屋瓦 | Poly Haven (CC0) |
| cobblestone_floor_07_* | 石板路、入户平台 | Poly Haven (CC0) |
| old_stone_wall_02_* | 石基座（可选石墙材质） | Poly Haven (CC0) |
| leafy_grass_* | 地形草坪 | Poly Haven (CC0) |
| grass_path_2_* / cobble_diff 等旧贴图 | 备用 | Poly Haven (CC0) |

## 环境光（public/assets/env/）

- afternoon_2k.hdr / dusk_2k.hdr / night_2k.hdr — Poly Haven HDRI (CC0)，当前启用 afternoon。

## 已知缺口（如实记录）

- Poly Haven 灰泥纹理均为水泥灰调，通过材质 color 通道 >1 提亮为奶油白（保留颗粒质感）。
- 蓝色塑料桶 barrel_03 与乡村风格不符，已从场景移除。
- 未使用任何 AI 付费生成资产（用户无 Tripo 积分）。

## 家具扩充（2026-11-21 第二批，全部 Poly Haven CC0）
| 资产 | 用途 |
|---|---|
| round_wooden_table_01 | 客厅圆木几 |
| side_table_01 | 客厅沙发边几 |
| small_wooden_table_01 | 卧室小木桌 |
| painted_wooden_cabinet_02 | 卧室/客厅彩绘立柜（蓝灰漆） |
| wooden_display_shelves_01 | 卧室展示架 |
| wooden_bowl_01 | 厨房/卧室木碗 |
| pot_enamel_01 | 厨房搪瓷罐 |
| decorative_book_set_01 | 无 gltf 格式弃用（改程序化书堆 makeBookStack） |

## Blender 建模资产（scripts/*.py 可重复执行，2026-11-21）
| 资产 | 脚本 | 说明 |
|---|---|---|
| kitchen_counter / kitchen_shelf / kitchen_window (glb) | 早期脚本 | 橱柜/搁架/多格窗 |
| kitchen_set / shelf_set (glb) | scripts/blender_kitchen.py | 倒角橱柜组（柜门/把手/布尔陶瓷水槽/黄铜弯管龙头/玻璃瓶/茶杯/砧板）/托架搁架 |
| curtain_fold / curtain_anim (glb) | scripts/blender_kitchen.py + blender_cloth.py | 褶皱帘 / 骨骼动画帘（96 帧风摆） |
| duvet (glb) | scripts/blender_cloth.py | Cloth Sim 烤制被褥（40 帧落在床垫） |
| pillow / blanket (glb) | scripts/blender_softprops.py | 布料枕头 / 沙发搭毯 |
| window_frame (glb) | scripts/blender_window_frame.py | 1.2×1.25m 多格木窗模块（倒角框+窗棂+玻璃+石窗台），引擎按洞口非均匀缩放 |
| 材质贴图 | scripts/blender_kitchen_render.py | EEVEE 基准渲染对照（docs/acceptance/） |

## 草皮调色（2026-11-22）
leafy_grass 原图为枯黄干草照片。Terrain.ts 运行时 canvas 处理：`hue-rotate(32deg) saturate(1.5) brightness(1.38) contrast(0.95)` → 明亮暖黄绿草皮（参考图草坪色）。草叶实例颜色 HSL(0.24-0.29, 0.5, 0.42-0.52) 同步。
