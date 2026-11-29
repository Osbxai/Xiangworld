import * as THREE from 'three';
import { Engine } from './core/Engine';
import { Input } from './core/Input';
import { AssetManager } from './core/AssetManager';
import { Lighting } from './systems/Lighting';
import { Weather } from './systems/Weather';
import { PostFX } from './systems/PostFX';
import { Terrain } from './world/Terrain';
import { Vegetation } from './world/Vegetation';
import { Courtyard } from './world/Courtyard';
import { Town } from './world/Town';
import { Beach } from './world/Beach';
import { AmusementPark } from './world/AmusementPark';
import { NPCSystem } from './world/NPCSystem';
import { Interior } from './world/Interior';
import { getMaterials } from './world/Materials';
import { HouseModel, type HouseData, WALL_H } from './building/HouseModel';
import { HouseBuilder } from './building/HouseBuilder';
import { BuildEditor, type EditorMode } from './building/BuildEditor';
import { FurnitureSystem } from './building/FurnitureSystem';
import { OrbitCam } from './player/OrbitCam';
import { FirstPerson } from './player/FirstPerson';
import { UI } from './ui/UI';

const MODEL_LIST = [
  'jacaranda_tree', 'island_tree_01', 'island_tree_02',
  'tree_small_02', 'shrub_01', 'shrub_02', 'shrub_03', 'shrub_04', 'fern_02',
  'celandine_01', 'dandelion_01', 'tree_stump_01',
  { name: 'blender_turf_patch', ext: 'glb' as const },
  'outdoor_table_chair_set_01', 'wooden_picnic_table', 'barrel_03', 'wooden_crate_01',
  'wooden_lantern_01', 'planter_pot_clay', 'potted_plant_01', 'potted_plant_02',
  'potted_plant_04', 'ceramic_pot', 'wooden_bucket_01', 'wooden_broom', 'wooden_ladder',
  'wine_barrel_01',
  'dining_table', 'dining_chair_02', 'painted_wooden_chair_01', 'painted_wooden_nightstand',
  'wooden_bookshelf_worn', 'Rockingchair_01', 'antique_ceramic_vase_01',
  'lantern_chandelier_01', 'wooden_stool_01',
  'round_wooden_table_01', 'side_table_01', 'small_wooden_table_01',
  'painted_wooden_cabinet_02', 'wooden_display_shelves_01',
  'wooden_bowl_01', 'pot_enamel_01',
  { name: 'kitchen_counter', ext: 'glb' as const },
  { name: 'kitchen_set', ext: 'glb' as const },
  { name: 'kitchen_shelf', ext: 'glb' as const },
  { name: 'kitchen_window', ext: 'glb' as const },
  { name: 'curtain_fold', ext: 'glb' as const },
  { name: 'curtain_anim', ext: 'glb' as const }, { name: 'duvet', ext: 'glb' as const },
  { name: 'pillow', ext: 'glb' as const }, { name: 'blanket', ext: 'glb' as const },
  { name: 'window_frame', ext: 'glb' as const },
  { name: 'door_module', ext: 'glb' as const },
  { name: 'ivy', ext: 'glb' as const },
];

function demoHouse(): HouseData {
  const W = { x: -7, z: -5 }, E = { x: 7, z: -5 };
  const NW = { x: -7, z: 5 }, NE = { x: 7, z: 5 };
  let id = 900;
  const wall = (a: { x: number; z: number }, b: { x: number; z: number }, mat: 'plaster' | 'plasterOld' | 'stoneBase' = 'plaster') => ({
    id: id++, a: { ...a }, b: { ...b }, height: WALL_H, thickness: 0.18, material: mat,
  });
  const walls = [
    wall(W, E),
    wall(NW, NE),
    wall(W, NW),
    wall(E, NE),
    wall({ x: 0, z: -5 }, { x: 0, z: 5 }),
    wall({ x: 0, z: 0 }, { x: 7, z: 0 }, 'plasterOld'),
  ];
  const walls_ = walls.map((w) => ({ ...w }));
  const openings = [
    { id: 101, wallId: 901, offset: 5.5, width: 1.1, sill: 0, height: 2.2, kind: 'door' as const },
    { id: 102, wallId: 901, offset: 2.6, width: 1.4, sill: 0.95, height: 1.35, kind: 'window' as const },
    { id: 103, wallId: 901, offset: 10.5, width: 1.5, sill: 0.95, height: 1.35, kind: 'window' as const },
    { id: 104, wallId: 900, offset: 3.5, width: 2.0, sill: 0.95, height: 1.55, kind: 'window' as const },
    { id: 105, wallId: 902, offset: 2.3, width: 1.35, sill: 0.95, height: 1.35, kind: 'window' as const },
    { id: 106, wallId: 902, offset: 7.7, width: 1.35, sill: 0.95, height: 1.35, kind: 'window' as const },
    { id: 107, wallId: 903, offset: 2.5, width: 1.6, sill: 0.95, height: 1.4, kind: 'window' as const },
    { id: 108, wallId: 903, offset: 7.5, width: 1.5, sill: 0.95, height: 1.4, kind: 'window' as const },
    { id: 109, wallId: 904, offset: 7.6, width: 0.95, sill: 0, height: 2.15, kind: 'door' as const },
    { id: 110, wallId: 904, offset: 2.2, width: 0.95, sill: 0, height: 2.15, kind: 'door' as const },
    { id: 111, wallId: 905, offset: 2.8, width: 0.95, sill: 0, height: 2.15, kind: 'door' as const },
  ];
  return {
    walls: walls_,
    floors: [
      { id: 201, poly: [W, E, NE, NW], y: 0.12, material: 'floorWood' },
      { id: 202, poly: [{ x: 6.4, z: 5.2 }, { x: -6.4, z: 5.2 }, { x: -5.6, z: 8.6 }, { x: 5.6, z: 8.6 }], y: 0.1, material: 'cobble' },
    ],
    openings,
    roof: { eave: 0.5, pitchDeg: 35, material: 'roofTile' },
    furniture: [],
  };
}

async function boot() {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const engine = new Engine(canvas);
  const input = new Input(canvas);
  const mats = getMaterials();

  const terrain = new Terrain('assets/tex');
  engine.scene.add(terrain.mesh);

  const lighting = new Lighting(engine);
  const weather = new Weather(engine, lighting, terrain);
  void PostFX;

  const assets = new AssetManager();
  for (const m of MODEL_LIST) {
    if (typeof m === 'string') assets.add(m);
    else assets.add(m.name, 1, m.ext);
  }

  const fill = document.getElementById('loadbar-fill')!;
  const msg = document.getElementById('loadmsg')!;

  await assets.loadAll((p) => {
    fill.style.width = `${(p.loaded / p.total) * 100}%`;
    msg.textContent = `加载资产 ${p.loaded}/${p.total}`;
  });

  const vegetation = new Vegetation(engine.scene, terrain, assets);
  vegetation.build();
  weather.onSnowChange = (s) => vegetation.setSnow(s);

  const courtyard = new Courtyard(terrain, assets, mats);
  courtyard.build();
  engine.scene.add(courtyard.group);

  const town = new Town(terrain, mats, assets);
  town.build();
  engine.scene.add(town.group);

  const beach = new Beach(terrain, mats);
  beach.build();
  engine.scene.add(beach.group);

  const park = new AmusementPark(terrain, mats);
  park.build();
  engine.scene.add(park.group);

  const npcs = new NPCSystem(terrain);
  npcs.build();
  engine.scene.add(npcs.group);

  const interior = new Interior(assets, mats);
  interior.build();
  engine.scene.add(interior.group);

  const model = new HouseModel();
  if (!model.load()) model.data = demoHouse();
  const builder = new HouseBuilder(model, mats, assets);
  builder.rebuild();
  engine.scene.add(builder.group);

  const editor = new BuildEditor(model, builder, input, engine.camera, terrain);
  const orbit = new OrbitCam(engine, input);
  const furniture = new FurnitureSystem(model, assets, input, engine.camera, terrain);
  engine.scene.add(furniture.group);
  editor.onDeleteFurniture = (e) => furniture.deleteAtPointer(e);

  const firstPerson = new FirstPerson(
    engine,
    input,
    terrain,
    builder,
    () => [
      ...interior.colliders,
      ...courtyard.colliders,
      ...town.colliders,
      ...beach.colliders,
      ...park.colliders,
      ...npcs.colliders,
      ...furniture.colliders.values(),
    ],
    () => interior.loftColliders,
  );
  firstPerson.npcGroup = npcs.group;
  firstPerson.onTalkNPC = (idOrPos) => npcs.talkTo(idOrPos);
  firstPerson.onToggleFireplace = () => interior.toggleFireplace();
  firstPerson.getFerrisRidePos = () => park.getRideGondolaWorldPos();
  firstPerson.ferrisCenter.copy(park.wheelCenter);

  const camDir = new THREE.Vector3();
  engine.registerUpdate((dt, t) => {
    lighting.update(dt);
    weather.update(dt, t);
    orbit.update(dt);
    terrain.update(t, weather.windLevel);
    vegetation.windStrength = weather.windLevel;
    vegetation.update(t);
    const nightOrStorm = lighting.preset === 'night' ? 1.8 : lighting.preset === 'dusk' ? 1.3 : weather.kind === 'sunny' ? 0.35 : 1.15;
    town.update(t, nightOrStorm, engine.camera.position);
    beach.update(t, weather.windLevel, lighting.preset);
    park.update(t, lighting.preset === 'night' || lighting.preset === 'dusk');
    npcs.update(dt, t, engine.camera.position, lighting.preset === 'night');
    interior.update(dt, t, weather.windLevel);
    editor.update();
    furniture.update();
    firstPerson.update(dt);
    builder.updateDoors(dt);
    engine.camera.getWorldDirection(camDir);
    ui.updateMinimap(engine.camera.position.x, engine.camera.position.z, camDir.x, camDir.z, npcs.npcs, dt);
  });

  const enterWalk = (x: number, z: number, yawRad: number, pitchRad = -0.04, floor: 1 | 2 = 1) => {
    editor.setMode('select');
    furniture.cancelPending();
    orbit.enabled = false;
    firstPerson.enter(x, z, yawRad, pitchRad, floor);
  };

  const enterOrbit = () => {
    if (firstPerson.enabled) firstPerson.exit();
    orbit.enabled = true;
  };

  const ui = new UI(
    (m: EditorMode | 'roam') => {
      if (m === 'roam') {
        ui.closeCatalog();
        enterWalk(-1.2, 8.8, 0, -0.03, 1);
        return;
      }
      enterOrbit();
      editor.setMode(m);
      if (m === 'furniture') ui.openCatalog();
    },
    {
      undo: () => model.undo(),
      redo: () => model.redo(),
      roof: () => builder.setRoofVisible(!builder.roofVisible),
      save: () => model.save(),
      beginPlace: (e) => furniture.beginPlace(e),
      sun: (preset) => {
        if (preset === 'cycle') { lighting.cycle = !lighting.cycle; return; }
        lighting.cycle = false;
        lighting.setPreset(preset);
      },
      weather: (w) => {
        weather.setWeather(w);
      },
      rainKind: (rk) => {
        weather.setRainKind(rk);
      },
      wind: (level) => {
        weather.setWind(level);
      },
      microWeather: (m) => {
        weather.setMicroWeather(m);
      },
      view: (v) => {
        if (v === 'courtyard') {
          enterOrbit();
          orbit.flyTo(new THREE.Vector3(0.0, 2.8, 5.2), 20.5, Math.PI * 0.13, Math.PI * 0.2);
        } else if (v === 'town') {
          enterOrbit();
          orbit.flyTo(new THREE.Vector3(0.0, 2.8, 16.0), 44.0, Math.PI * 0.16, Math.PI * 0.34);
        } else if (v === 'tavern') {
          enterWalk(-19.5, 26.8, 0.35, -0.04, 1);
        } else if (v === 'park') {
          enterWalk(22.2, 24.5, -2.65, -0.02, 1);
        } else if (v === 'beach') {
          enterWalk(0.0, 44.5, Math.PI, -0.06, 1);
        } else if (v === 'living') {
          enterWalk(-2.1, 3.2, 0.42, -0.05, 1);
        } else if (v === 'kitchen') {
          enterWalk(1.35, 2.45, -Math.PI / 2, -0.05, 1);
        } else if (v === 'bedroom') {
          enterWalk(1.8, -1.1, -0.62, -0.05, 1);
        } else if (v === 'loft') {
          enterWalk(-2.6, -2.4, -0.7, -0.06, 2);
        } else if (v === 'roam') {
          enterWalk(-1.5, 9.2, 0, -0.03, 1);
        }
      },
    },
  );
  firstPerson.onStatus = (text) => ui.setHint(text);
  npcs.onAmbientGreet = (text) => ui.setHint(text);
  ui.setActive('select');

  model.onChange(() => {
    builder.rebuild();
    furniture.rebuild();
    furniture.wallColliders = builder.colliders;
  });
  furniture.wallColliders = builder.colliders;
  furniture.rebuild();

  Object.assign(window, {
    __engine: engine, __house: model, __builder: builder, __editor: editor,
    __lighting: lighting, __weather: weather, __town: town, __beach: beach,
    __park: park, __npcs: npcs, __terrain: terrain, __assets: assets, __orbit: orbit,
    __interior: interior, __furniture: furniture, __fp: firstPerson, __vegetation: vegetation,
  });

  engine.start();

  const loading = document.getElementById('loading')!;
  loading.style.opacity = '0';
  setTimeout(() => loading.remove(), 700);

  console.log('[cottage-villa] 启动完成。');
}

boot().catch((e) => {
  const msg = document.getElementById('loadmsg')!;
  msg.textContent = `启动失败: ${e}`;
  console.error(e);
});
