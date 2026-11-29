import type { EditorMode } from '../building/BuildEditor';
import { CATALOG, CATEGORY_LABELS, type CatalogEntry, type FurnitureCategory } from '../building/FurnitureSystem';
import type { WeatherKind, RainKind, MicroWeatherKind } from '../systems/Weather';
import type { TimePreset } from '../systems/Lighting';

export type ViewPreset = 'courtyard' | 'living' | 'kitchen' | 'bedroom' | 'loft' | 'town' | 'tavern' | 'park' | 'beach' | 'roam';

const ICONS: Record<string, string> = {
  compass: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#46b593"/><polygon points="16.8 7.2 14.3 14.3 7.2 16.8 9.7 9.7" fill="#fff8e1"/><circle cx="12" cy="12" r="1.8" fill="#e67e22"/></svg>',
  courtyard: '<svg viewBox="0 0 24 24"><path d="M3 11 12 3.5 21 11v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V11Z" fill="#f7e4c8"/><path d="M2 11.5 12 3l10 8.5-1.5 1.8L12 6l-8.5 7.3L2 11.5Z" fill="#d96b43"/><rect x="9.5" y="14" width="5" height="7.5" rx="1" fill="#4aa886"/></svg>',
  living: '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="8" rx="3" fill="#e59866"/><rect x="2" y="11" width="20" height="7" rx="2.5" fill="#d47b4a"/><rect x="5" y="18" width="2.4" height="3" rx="1" fill="#7c5032"/><rect x="16.6" y="18" width="2.4" height="3" rx="1" fill="#7c5032"/></svg>',
  kitchen: '<svg viewBox="0 0 24 24"><path d="M7 11a5 5 0 0 1 10 0v1H7v-1Z" fill="#f4b942"/><rect x="4" y="11.5" width="16" height="8.5" rx="2.5" fill="#e67e45"/><circle cx="12" cy="5.5" r="1.6" fill="#e67e45"/><rect x="7" y="14.5" width="10" height="2" rx="1" fill="#fff5e0"/></svg>',
  bedroom: '<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="8" rx="2.5" fill="#7c9ce0"/><rect x="3" y="6" width="3" height="15" rx="1.2" fill="#8c6244"/><rect x="18" y="11" width="3" height="10" rx="1.2" fill="#8c6244"/><rect x="7" y="8.5" width="5.5" height="3.2" rx="1.5" fill="#fff6e6"/></svg>',
  loft: '<svg viewBox="0 0 24 24"><path d="M3 19V11l9-7.5L21 11v8H3Z" fill="#e9d7b9"/><path d="M2 11.5 12 3l10 8.5-1.5 1.7L12 6l-8.5 7.2L2 11.5Z" fill="#5e87b8"/><path d="M6 19v-3h4v-3h4v-3h4v9H6Z" fill="#d48c52"/></svg>',
  town: '<svg viewBox="0 0 24 24"><rect x="3" y="10" width="8.5" height="11" rx="1" fill="#f2d5a7"/><polygon points="2 10.5 7.25 5 12.5 10.5" fill="#d96b43"/><rect x="12.5" y="12.5" width="8.5" height="8.5" rx="1" fill="#c7e2d9"/><polygon points="11.5 13 16.75 8 22 13" fill="#469682"/><rect x="5.8" y="14.5" width="2.8" height="3.5" rx=".6" fill="#4d799e"/></svg>',
  tavern: '<svg viewBox="0 0 24 24"><path d="M6 5h10v7a5 5 0 0 1-10 0V5Z" fill="#e69f3a"/><path d="M16 7h2.5a2.5 2.5 0 0 1 0 5H16" fill="none" stroke="#c87d28" stroke-width="2.2"/><rect x="9.8" y="16" width="2.4" height="4" fill="#9a6434"/><rect x="7" y="19.5" width="8" height="2" rx="1" fill="#9a6434"/><path d="M6 5h10v2.4H6Z" fill="#fff8e6"/></svg>',
  park: '<svg viewBox="0 0 24 24"><circle cx="12" cy="10.5" r="7" fill="none" stroke="#e67e96" stroke-width="2.2"/><circle cx="12" cy="10.5" r="2.2" fill="#f5b841"/><path d="M12 3.5v14M5 10.5h14" stroke="#f5b841" stroke-width="1.6"/><path d="m7 21 5-8.5 5 8.5" fill="none" stroke="#5b88c2" stroke-width="2.2" stroke-linecap="round"/></svg>',
  beach: '<svg viewBox="0 0 24 24"><path d="M5 10a7 7 0 0 1 14 0H5Z" fill="#f07464"/><rect x="11.2" y="10" width="1.6" height="6.5" fill="#a67449"/><path d="M2 17.5c2.2-1.6 4.4-1.6 6.6 0s4.4 1.6 6.6 0 4.4-1.6 6.8 0v4H2v-4Z" fill="#3da4d4"/></svg>',
  roam: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5.5" r="2.6" fill="#42b592"/><path d="M9 20.5 11.2 14l3.5 2.4V21" fill="none" stroke="#2c8f72" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.5 11.2 11.8 9.2l3.8 2.4" fill="none" stroke="#42b592" stroke-width="2.4" stroke-linecap="round"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#ffcf6b"/><circle cx="12" cy="12" r="7.2" fill="#fffaf0"/><path d="M12 7.5v4.8l3.4 2" fill="none" stroke="#d97b29" stroke-width="2.2" stroke-linecap="round"/></svg>',
  morning: '<svg viewBox="0 0 24 24"><path d="M6.5 17a5.5 5.5 0 0 1 11 0H6.5Z" fill="#f6a742"/><path d="M12 4v3M5 9.5l2 2M19 9.5l-2 2M3 17.5h18" stroke="#e88a2e" stroke-width="2" stroke-linecap="round"/></svg>',
  afternoon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#f7b538"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" stroke="#f09a2b" stroke-width="2" stroke-linecap="round"/></svg>',
  dusk: '<svg viewBox="0 0 24 24"><path d="M6.5 16.5a5.5 5.5 0 0 1 11 0H6.5Z" fill="#e66c56"/><rect x="3" y="17" width="18" height="2.2" rx="1" fill="#8b6ca8"/><rect x="6" y="20.2" width="12" height="2" rx="1" fill="#b08cc9"/></svg>',
  night: '<svg viewBox="0 0 24 24"><path d="M19.5 14.2A7.8 7.8 0 0 1 9.8 4.5a7.8 7.8 0 1 0 9.7 9.7Z" fill="#6782d4"/><circle cx="17.5" cy="6.5" r="1.4" fill="#ffd966"/></svg>',
  sunny: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5.2" fill="#ffb830"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.2 5.2l1.8 1.8M17 17l1.8 1.8M18.8 5.2 17 7M7 17l-1.8 1.8" stroke="#f29924" stroke-width="2" stroke-linecap="round"/></svg>',
  cloudy: '<svg viewBox="0 0 24 24"><path d="M7 18.5h10.5a4 4 0 0 0 .5-7.96A5.6 5.6 0 0 0 6.8 9.4 4 4 0 0 0 7 18.5Z" fill="#8cb8d8"/></svg>',
  rain: '<svg viewBox="0 0 24 24"><path d="M6.8 14.5h10.8a3.5 3.5 0 0 0 .4-6.97 5 5 0 0 0-9.6-.8A3.3 3.3 0 0 0 6.8 14.5Z" fill="#6b9cc4"/><path d="m9 16.8-1.2 3.4M13 16.8l-1.2 3.4M17 16.8l-1.2 3.4" stroke="#3c9ae0" stroke-width="2.2" stroke-linecap="round"/></svg>',
  snow: '<svg viewBox="0 0 24 24"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" stroke="#5db4e8" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="12" r="2.4" fill="#bfe8ff"/></svg>',
  wind: '<svg viewBox="0 0 24 24"><path d="M3 8h11a2.5 2.5 0 1 0-2.5-2.5M3 12h15a2.5 2.5 0 1 1-2.5 2.5M3 16h8a2 2 0 1 1-2 2" fill="none" stroke="#42b592" stroke-width="2.2" stroke-linecap="round"/></svg>',
  build: '<svg viewBox="0 0 24 24"><path d="m14.8 4.6 4.6 4.6L8.6 20H4v-4.6L14.8 4.6Z" fill="#f09a43"/><path d="m12.8 6.6 4.6 4.6" stroke="#fff3db" stroke-width="2"/><polygon points="4 20 8.2 20 4 15.8" fill="#5c6f7a"/></svg>',
};

const PARTY_PROFILES: Record<string, { bg: string; icon: string }> = {
  '陆屿': { bg: 'linear-gradient(135deg, #52a4e8, #3274b8)', icon: '<svg viewBox="0 0 24 24"><path d="M12 3C7 8 6 13.5 12 20.5 18 13.5 17 8 12 3Z" fill="#e8f8ff"/><path d="M12 7v12" stroke="#3274b8" stroke-width="1.6" stroke-linecap="round"/></svg>' },
  '林栖': { bg: 'linear-gradient(135deg, #f0a448, #cc7224)', icon: '<svg viewBox="0 0 24 24"><path d="M6 6h12l-6 7.5L6 6Z" fill="#fff6e0"/><path d="M12 13.5V19M8.5 19h7" stroke="#fff6e0" stroke-width="2" stroke-linecap="round"/></svg>' },
  '沈知许': { bg: 'linear-gradient(135deg, #42b8a8, #26827c)', icon: '<svg viewBox="0 0 24 24"><rect x="4" y="7.5" width="16" height="11" rx="2.5" fill="#eafffc"/><circle cx="12" cy="13" r="3.2" fill="#26827c"/><path d="M9 7.5 10.5 5h3L15 7.5" fill="#eafffc"/></svg>' },
  '江逾白': { bg: 'linear-gradient(135deg, #9b74e8, #6b46b8)', icon: '<svg viewBox="0 0 24 24"><polygon points="12 3 14.6 9.2 21 9.8 16.1 14 17.6 20.5 12 17 6.4 20.5 7.9 14 3 9.8 9.4 9.2" fill="#fff6d6"/></svg>' },
  '顾清晏': { bg: 'linear-gradient(135deg, #5ec47c, #348c52)', icon: '<svg viewBox="0 0 24 24"><path d="M5 6.5A2.5 2.5 0 0 1 7.5 4H12v15.5H7.5A2.5 2.5 0 0 0 5 21V6.5Z" fill="#f0fff4"/><path d="M19 6.5A2.5 2.5 0 0 0 16.5 4H12v15.5h4.5A2.5 2.5 0 0 1 19 21V6.5Z" fill="#d4f7de"/></svg>' },
  '谢砚辞': { bg: 'linear-gradient(135deg, #e87488, #ba4862)', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5" fill="#fff2f5"/><circle cx="9.2" cy="10" r="1.4" fill="#e87488"/><circle cx="14.5" cy="9.5" r="1.4" fill="#f0a448"/><circle cx="10.2" cy="14.5" r="1.4" fill="#46b593"/><circle cx="14.8" cy="14.2" r="1.4" fill="#52a4e8"/></svg>' },
};

function setBtnContent(btn: HTMLButtonElement, iconKey: string | null, label: string) {
  btn.innerHTML = iconKey && ICONS[iconKey]
    ? `<span class="hud-ic">${ICONS[iconKey]}</span><span>${label}</span>`
    : `<span>${label}</span>`;
}

interface BuildBtn {
  label: string;
  mode: EditorMode | 'undo' | 'redo' | 'roof' | 'save' | 'furniture';
}

const BUILD_BTNS: BuildBtn[] = [
  { label: '选择', mode: 'select' },
  { label: '画墙', mode: 'wall' },
  { label: '地板', mode: 'floor' },
  { label: '安门', mode: 'door' },
  { label: '安窗', mode: 'window' },
  { label: '删除', mode: 'delete' },
  { label: '米白墙', mode: 'material-plaster' },
  { label: '旧墙面', mode: 'material-plasterOld' },
  { label: '石墙', mode: 'material-stoneBase' },
  { label: '木地板', mode: 'material-floorWood' },
  { label: '石板地', mode: 'material-cobble' },
  { label: '家具目录', mode: 'furniture' },
  { label: '撤销', mode: 'undo' },
  { label: '重做', mode: 'redo' },
  { label: '屋顶', mode: 'roof' },
  { label: '保存', mode: 'save' },
];

const MICRO_CYCLE: Array<{ id: MicroWeatherKind; label: string }> = [
  { id: 'breeze', label: '清风' },
  { id: 'petals', label: '落樱' },
  { id: 'fireflies', label: '流萤' },
];

const RAIN_MODES: Array<{ id: RainKind; label: string }> = [
  { id: 'drizzle', label: '小雨' },
  { id: 'sunshower', label: '太阳雨' },
  { id: 'rainbow', label: '彩虹雨' },
  { id: 'heavy', label: '暴雨' },
  { id: 'thunder', label: '雷阵雨' },
];

const LOC_NAMES: Record<ViewPreset, string> = {
  courtyard: '乡筑别墅 · 紫藤阳光庭院',
  living: '乡筑别墅 · 一楼壁炉客厅',
  kitchen: '乡筑别墅 · 乡村厨房',
  bedroom: '乡筑别墅 · 一楼阳光主卧',
  loft: '乡筑别墅 · 二楼套房与书房',
  town: '欧式海滨小镇 · 喷泉广场',
  tavern: '海滨小镇 · 橡木乡间酒馆',
  park: '海滨游乐园 · 复古摩天轮',
  beach: '南海岸金色沙滩 · 蔚蓝海湾',
  roam: '自由探索 · 开放海滨小镇',
};

const HINTS: Record<string, string> = {
  courtyard: '鼠标左键环绕观察 · 右上角彩色圆形按钮可调时辰、天象风力与建造',
  living: '一楼客厅：靠近西墙石砌壁炉按 E 点火 · 按 E 坐沙发 · F 开关门窗',
  kitchen: '一楼厨房：靠近灶台按 E 做菜 · 靠近餐桌按 E 入座 · F 开关门窗',
  bedroom: '一楼主卧：靠近大床按 E 躺下小憩 · 按 F 开关门窗 · 空格切换视角锁定',
  loft: '二楼套房：按 E 躺四柱大床 / 复古浴缸泡澡 / 书房阅读，或走上阳台看海',
  town: '小镇全景：切至「漫游」可推门参观 11 栋精装邻居家与商铺，按 E 与伙伴互动',
  tavern: '橡木酒馆：靠近调酒师林栖按 E 对话，漫步感受橡木桶与实木吧台',
  park: '海滨游乐园：走近复古摩天轮按 E 登舱升空俯瞰全镇海湾',
  beach: '金色海滨沙滩：WASD 漫步木栈道与细沙滩，往南涉水即可下海畅游',
  roam: '自由漫游：WASD 移动 · E 键互动/对话/乘坐设施 · F 键开关门窗',
  select: '选择模式：点击并拖拽已摆家具可移动 · R 旋转 · Delete 删除',
  wall: '画墙：点击地面起点 → 再点击结束 · Esc 退出',
  floor: '地板：依次点击多边形顶点闭合 · Esc 取消',
  door: '安门：点击墙体放置门洞',
  window: '安窗：点击墙体放置窗洞',
  delete: '删除模式：直接左键点击任意已摆家具、墙体、地板或门窗即可删除',
  furniture: '点击家具后在地面放置 · 拖拽移动 · R 旋转 · 切「删除」或按 Delete 删除',
};

export class UI {
  private viewBtns = new Map<ViewPreset, HTMLButtonElement>();
  private sunBtns = new Map<string, HTMLButtonElement>();
  private weatherBtns = new Map<WeatherKind, HTMLButtonElement>();
  private rainBtns = new Map<RainKind, HTMLButtonElement>();
  private buildBtns = new Map<string, HTMLButtonElement>();
  private rainSubbar: HTMLElement;
  private microBtn: HTMLButtonElement;
  private microIdx = 0;
  private drawers: Array<{ btn: HTMLButtonElement; el: HTMLElement }> = [];
  private buildDrawer: HTMLElement;
  private buildToggleBtn: HTMLButtonElement;
  private hint: HTMLElement;
  private locSub: HTMLElement;
  private locFps: HTMLElement;
  private mapCanvas: HTMLCanvasElement;
  private mapCtx: CanvasRenderingContext2D;
  private mapFrame: HTMLElement;
  private compassTrack: HTMLElement;
  private partyRoster: HTMLElement;
  private partyNodes = new Map<string, { row: HTMLElement; state: HTMLElement }>();
  private fpsAcc = 0;
  private fpsFrames = 0;
  private catalogPanel: HTMLElement | null = null;

  constructor(
    private setMode: (m: EditorMode | 'roam') => void,
    private actions: {
      undo: () => void;
      redo: () => void;
      roof: () => void;
      save: () => void;
      beginPlace: (e: CatalogEntry) => void;
      sun: (p: TimePreset | 'cycle') => void;
      weather: (w: WeatherKind) => void;
      rainKind: (rk: RainKind) => void;
      wind: (level: number) => void;
      microWeather: (m: MicroWeatherKind) => void;
      view: (v: ViewPreset) => void;
    },
  ) {
    const root = document.getElementById('ui-root')!;

    const mapWrap = document.createElement('div');
    mapWrap.className = 'game-map-wrap';
    const mapFrame = document.createElement('div');
    mapFrame.className = 'minimap-frame';
    mapFrame.title = '点击放大 / 缩小小镇实时雷达地图';
    mapFrame.innerHTML =
      '<canvas class="minimap-canvas" width="240" height="240"></canvas>' +
      '<span class="minimap-cardinal n">N</span>' +
      '<span class="minimap-cardinal s">S</span>' +
      '<span class="minimap-cardinal w">W</span>' +
      '<span class="minimap-cardinal e">E</span>';
    mapFrame.addEventListener('click', () => mapFrame.classList.toggle('expanded'));
    this.mapFrame = mapFrame;
    this.mapCanvas = mapFrame.querySelector('canvas') as HTMLCanvasElement;
    this.mapCtx = this.mapCanvas.getContext('2d')!;
    mapWrap.appendChild(mapFrame);

    root.appendChild(mapWrap);

    // 顶部中央：开放世界标志性动态方向罗盘条 + 区域铭牌与帧率
    const compassWrap = document.createElement('div');
    compassWrap.className = 'ow-compass-wrap';
    const ticks = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const trackHtml = [...ticks, ...ticks, ...ticks]
      .map((t) => `<span class="ow-compass-tick ${t === 'N' ? 'north' : t.length > 1 ? 'minor' : ''}">${t}</span>`)
      .join('');
    compassWrap.innerHTML =
      `<div class="ow-compass-bar"><div class="ow-compass-track">${trackHtml}</div><div class="ow-compass-needle"></div></div>` +
      `<div class="ow-zone-line"><span class="loc-ic">${ICONS.compass}</span><span class="loc-sub">乡筑两层别墅</span><span class="loc-fps">60 FPS</span></div>`;
    this.compassTrack = compassWrap.querySelector('.ow-compass-track') as HTMLElement;
    this.locSub = compassWrap.querySelector('.loc-sub') as HTMLElement;
    this.locFps = compassWrap.querySelector('.loc-fps') as HTMLElement;
    root.appendChild(compassWrap);

    const envStack = document.createElement('div');
    envStack.className = 'game-env-stack';

    const iconBar = document.createElement('div');
    iconBar.className = 'gi-top-icons';

    const makeCircleBtn = (iconKey: string, label: string, title: string, keycap: string) => {
      const btn = document.createElement('button');
      btn.className = 'gi-circle-btn';
      btn.title = title;
      btn.innerHTML = `<span class="hud-ic">${ICONS[iconKey] ?? ''}</span><span class="gi-keycap">${keycap}</span><span class="gi-circle-label">${label}</span>`;
      iconBar.appendChild(btn);
      return btn;
    };

    const timeToggleBtn = makeCircleBtn('clock', '时辰', '调节日照与昼夜时辰', 'T');
    const weatherToggleBtn = makeCircleBtn('sunny', '天象', '切换天气、风力与氛围特效', 'W');
    this.buildToggleBtn = makeCircleBtn('build', '建造', '打开家园建造与家具布置', 'B');
    const roamQuickBtn = makeCircleBtn('roam', '漫游', '一键进入第一人称自由漫游', 'V');
    roamQuickBtn.addEventListener('click', () => {
      this.closeAllDrawers();
      this.actions.view('roam');
      this.setActiveView('roam');
    });
    envStack.appendChild(iconBar);

    const timeDrawer = document.createElement('div');
    timeDrawer.className = 'gi-drawer';
    timeDrawer.innerHTML = '<div class="gi-drawer-title">日照时辰调节</div>';
    const timeRow = document.createElement('div');
    timeRow.className = 'gi-drawer-row';
    const suns: Array<[TimePreset, string]> = [
      ['morning', '晨曦'], ['afternoon', '午后'], ['dusk', '薄暮'], ['night', '星夜'],
    ];
    for (const [id, label] of suns) {
      const btn = document.createElement('button');
      btn.className = 'hud-btn';
      setBtnContent(btn, id, label);
      btn.addEventListener('click', () => {
        this.actions.sun(id);
        for (const [k, el] of this.sunBtns) el.classList.toggle('sun-active', k === id);
      });
      timeRow.appendChild(btn);
      this.sunBtns.set(id, btn);
    }
    this.sunBtns.get('afternoon')?.classList.add('sun-active');
    timeDrawer.appendChild(timeRow);
    envStack.appendChild(timeDrawer);

    const weatherDrawer = document.createElement('div');
    weatherDrawer.className = 'gi-drawer';
    weatherDrawer.innerHTML = '<div class="gi-drawer-title">天象 · 风力 · 氛围</div>';
    const weatherRow = document.createElement('div');
    weatherRow.className = 'gi-drawer-row';
    const weathers: Array<[WeatherKind, string]> = [
      ['sunny', '晴空'], ['cloudy', '多云'], ['rain', '降雨'], ['snow', '飘雪'],
    ];
    for (const [id, label] of weathers) {
      const btn = document.createElement('button');
      btn.className = 'hud-btn';
      setBtnContent(btn, id, label);
      btn.addEventListener('click', () => {
        this.actions.weather(id);
        for (const [k, el] of this.weatherBtns) el.classList.toggle('active', k === id);
        this.rainSubbar.classList.toggle('open', id === 'rain');
      });
      weatherRow.appendChild(btn);
      this.weatherBtns.set(id, btn);
    }
    this.weatherBtns.get('sunny')?.classList.add('active');

    const windWrap = document.createElement('label');
    windWrap.className = 'wind-slider-wrap';
    windWrap.innerHTML = `<span class="hud-ic">${ICONS.wind}</span><input type="range" class="wind-slider" min="0" max="180" value="42" title="自由调节风力大小" />`;
    const windInput = windWrap.querySelector('input') as HTMLInputElement;
    windInput.addEventListener('input', () => {
      const v = Number(windInput.value) / 100;
      this.actions.wind(v);
      const pct = Math.round((Number(windInput.value) / 180) * 100);
      this.setHint(`风力已调节至 ${pct}%（草浪、树冠、海浪与雨丝实时联动）`);
    });
    weatherRow.appendChild(windWrap);

    this.microBtn = document.createElement('button');
    this.microBtn.className = 'hud-btn';
    setBtnContent(this.microBtn, 'wind', MICRO_CYCLE[0].label);
    this.microBtn.addEventListener('click', () => {
      this.microIdx = (this.microIdx + 1) % MICRO_CYCLE.length;
      const cur = MICRO_CYCLE[this.microIdx];
      setBtnContent(this.microBtn, 'wind', cur.label);
      this.microBtn.classList.toggle('active', cur.id !== 'breeze');
      this.actions.microWeather(cur.id);
      this.setHint(`已切换氛围特效：${cur.label}`);
    });
    weatherRow.appendChild(this.microBtn);
    weatherDrawer.appendChild(weatherRow);

    this.rainSubbar = document.createElement('div');
    this.rainSubbar.className = 'rain-subbar';
    for (const r of RAIN_MODES) {
      const btn = document.createElement('button');
      btn.className = 'hud-btn';
      setBtnContent(btn, 'rain', r.label);
      btn.addEventListener('click', () => {
        this.actions.rainKind(r.id);
        for (const [k, el] of this.rainBtns) el.classList.toggle('active', k === r.id);
        for (const [k, el] of this.weatherBtns) el.classList.toggle('active', k === 'rain');
        this.setHint(
          r.id === 'rainbow'
            ? '已切换为「彩虹雨」：抬头看南面海湾天际，双层彩虹弧已升起！'
            : r.id === 'thunder'
              ? '已切换为「雷阵雨」：倾盆大雨伴随闪电，快回客厅点亮壁炉吧'
              : `已切换雨景模式：${r.label}`,
        );
      });
      this.rainSubbar.appendChild(btn);
      this.rainBtns.set(r.id, btn);
    }
    this.rainBtns.get('drizzle')?.classList.add('active');
    weatherDrawer.appendChild(this.rainSubbar);
    envStack.appendChild(weatherDrawer);

    this.buildDrawer = document.createElement('div');
    this.buildDrawer.className = 'gi-drawer';
    this.buildDrawer.innerHTML = '<div class="gi-drawer-title">家园建造与陈设</div>';
    const buildRow = document.createElement('div');
    buildRow.className = 'gi-drawer-row';
    for (const b of BUILD_BTNS) {
      const el = document.createElement('button');
      el.className = 'hud-btn';
      el.textContent = b.label;
      el.addEventListener('click', () => {
        if (b.mode === 'undo') return actions.undo();
        if (b.mode === 'redo') return actions.redo();
        if (b.mode === 'roof') return actions.roof();
        if (b.mode === 'save') { actions.save(); this.setHint('已保存到本地'); return; }
        this.setMode(b.mode as EditorMode);
        this.setActive(b.mode as string);
      });
      buildRow.appendChild(el);
      this.buildBtns.set(b.mode as string, el);
    }
    this.buildDrawer.appendChild(buildRow);
    envStack.appendChild(this.buildDrawer);

    this.drawers = [
      { btn: timeToggleBtn, el: timeDrawer },
      { btn: weatherToggleBtn, el: weatherDrawer },
      { btn: this.buildToggleBtn, el: this.buildDrawer },
    ];
    for (const d of this.drawers) {
      d.btn.addEventListener('click', () => {
        const willOpen = !d.el.classList.contains('open');
        this.closeAllDrawers();
        if (willOpen) {
          d.el.classList.add('open');
          d.btn.classList.add('active');
        }
      });
    }
    root.appendChild(envStack);

    this.partyRoster = document.createElement('div');
    this.partyRoster.className = 'gi-party-roster';
    root.appendChild(this.partyRoster);

    const dock = document.createElement('div');
    dock.className = 'game-dock';
    const views: Array<[ViewPreset, string]> = [
      ['courtyard', '庭院'],
      ['living', '客厅'],
      ['kitchen', '厨房'],
      ['bedroom', '卧室'],
      ['loft', '二楼'],
      ['town', '小镇'],
      ['tavern', '酒馆'],
      ['park', '游乐园'],
      ['beach', '海滩'],
      ['roam', '漫游'],
    ];
    for (const [id, label] of views) {
      const btn = document.createElement('button');
      btn.className = 'dock-btn';
      setBtnContent(btn, id, label);
      btn.addEventListener('click', () => {
        this.actions.view(id);
        this.setActiveView(id);
      });
      dock.appendChild(btn);
      this.viewBtns.set(id, btn);
    }
    root.appendChild(dock);

    this.hint = document.createElement('div');
    this.hint.className = 'hint';
    this.hint.textContent = HINTS.courtyard;
    root.appendChild(this.hint);
    this.setActiveView('courtyard');
  }

  private closeAllDrawers() {
    for (const d of this.drawers) {
      d.el.classList.remove('open');
      d.btn.classList.remove('active');
    }
    this.closeCatalog();
  }

  setActiveView(v: ViewPreset) {
    for (const [k, el] of this.viewBtns) el.classList.toggle('active', k === v);
    this.locSub.textContent = LOC_NAMES[v] ?? LOC_NAMES.courtyard;
    this.setHint(HINTS[v] ?? HINTS.courtyard);
    if (v !== 'courtyard' && v !== 'town' && v !== 'beach') {
      this.buildDrawer.classList.remove('open');
      this.buildToggleBtn.classList.remove('active');
      this.closeCatalog();
    }
  }

  setActive(mode: string) {
    for (const [key, el] of this.buildBtns) el.classList.toggle('active', key === mode);
    if (HINTS[mode]) this.setHint(HINTS[mode]);
    if (mode !== 'furniture') this.closeCatalog();
  }

  setHint(text: string) {
    this.hint.textContent = text;
  }

  private mapTimer = 0;

  updateMinimap(
    px: number,
    pz: number,
    dirX: number,
    dirZ: number,
    npcs: Array<{ name: string; x: number; z: number }>,
    dt: number,
  ) {
    this.fpsAcc += dt;
    this.fpsFrames++;
    if (this.fpsAcc >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsAcc);
      this.locFps.textContent = `${fps} FPS`;
      this.fpsAcc = 0;
      this.fpsFrames = 0;
    }
    this.mapTimer += dt;
    if (this.mapTimer < 0.1) return;
    this.mapTimer = 0;

    let zone = '立体山城海滨小镇';
    if (Math.abs(px) < 9 && pz > -7 && pz < 11) zone = '乡筑别墅 · 紫藤庭院';
    else if (pz < -32) zone = '山顶观海石台 · 书院';
    else if (pz < -12) zone = '半山步栈道 · 云端街区';
    else if (pz > 46) zone = '蔚蓝海湾 · 帆船渔港';
    else if (pz > 34) zone = '石砌海堤 · 金色沙滩';
    else if (Math.hypot(px - 23, pz - 31) < 11) zone = '复古海滨游乐园';
    else if (Math.hypot(px - 45, pz + 3) < 15) zone = '翡翠镜湖';
    else if (Math.hypot(px, pz - 25) < 9) zone = '喷泉中心广场';
    else if (px < -15 && pz > 26) zone = '橡木酒馆与精品街';
    else if (px > 30 && pz > 8) zone = '胡桃木家居馆与书屋';
    this.locSub.textContent = zone;

    npcs.forEach((n, idx) => {
      let entry = this.partyNodes.get(n.name);
      if (!entry) {
        const row = document.createElement('div');
        row.className = 'gi-party-member';
        const prof = PARTY_PROFILES[n.name] ?? {
          bg: 'linear-gradient(135deg, #52a4e8, #3274b8)',
          icon: ICONS.compass,
        };
        row.innerHTML =
          `<span class="gi-member-idx">${idx + 1}</span>` +
          `<div class="gi-member-meta"><span class="gi-member-name">${n.name}</span><span class="gi-member-state">漫步中</span><div class="gi-member-bar"><div class="gi-member-bar-fill"></div></div></div>` +
          `<div class="gi-member-avatar" style="background:${prof.bg}">${prof.icon}</div>`;
        this.partyRoster.appendChild(row);
        entry = { row, state: row.querySelector('.gi-member-state') as HTMLElement };
        this.partyNodes.set(n.name, entry);
      }
      const dist = Math.round(Math.hypot(n.x - px, n.z - pz));
      const nearby = dist <= 8;
      entry.row.classList.toggle('nearby', nearby);
      entry.state.textContent = nearby ? `附近 ${dist}m · 按 E 对话` : `小镇漫步 · ${dist}m`;
    });

    const ctx = this.mapCtx;
    const W = 240, H = 240, cx = 120, cy = 120;
    const scale = this.mapFrame.classList.contains('expanded') ? 1.45 : 1.78;
    const toMap = (wx: number, wz: number): [number, number] => [cx + (wx - px) * scale, cy + (wz - pz) * scale];

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#2d4b34';
    ctx.fillRect(0, 0, W, H);

    const [, hill1Y] = toMap(0, -14);
    const [, hill2Y] = toMap(0, -35);
    ctx.fillStyle = '#385c3d';
    ctx.fillRect(0, 0, W, Math.max(0, hill1Y));
    ctx.fillStyle = '#466a47';
    ctx.fillRect(0, 0, W, Math.max(0, hill2Y));

    const [, beachY] = toMap(0, 35.5);
    const [, seaY] = toMap(0, 48.5);
    ctx.fillStyle = '#d4c29a';
    ctx.fillRect(0, beachY, W, H - beachY);
    ctx.fillStyle = '#25698c';
    ctx.fillRect(0, seaY, W, H - seaY);

    const [lx, ly] = toMap(45, -3);
    ctx.fillStyle = '#358890';
    ctx.beginPath(); ctx.ellipse(lx, ly, 13 * scale, 9.5 * scale, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#cfc5b0';
    const [rx0, ry0] = toMap(-62, 23);
    ctx.fillRect(rx0, ry0, 124 * scale, 4 * scale);
    const [mx0, my0] = toMap(-40, -17);
    ctx.fillRect(mx0, my0, 82 * scale, 3 * scale);
    const [tx0, ty0] = toMap(-9, -40);
    ctx.fillRect(tx0, ty0, 18 * scale, 5.5 * scale);
    const [qx, qy] = toMap(0, 25);
    ctx.beginPath(); ctx.arc(qx, qy, 6.8 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5ebad6';
    ctx.beginPath(); ctx.arc(qx, qy, 2.2 * scale, 0, Math.PI * 2); ctx.fill();

    const [bx0, by0] = toMap(-1.6, 31);
    ctx.fillStyle = '#9e7550';
    ctx.fillRect(bx0, by0, 3.4 * scale, 24 * scale);

    const [vx, vy] = toMap(0, 0);
    ctx.fillStyle = '#f0be5e';
    ctx.fillRect(vx - 7 * scale, vy - 5 * scale, 14 * scale, 10 * scale);

    const buildings: Array<[number, number, number, number]> = [
      [-22, 14, 8.6, 6.8], [23, 13.5, 8.8, 6.8], [-21, 31.5, 10.6, 7.6], [-36.5, 15.8, 9.2, 7.2],
      [36.5, 15.5, 10.2, 7.4], [-35.5, 32, 9.4, 7.2], [50.5, 15.2, 9, 7], [-50.5, 15.6, 9, 7],
      [-20, -21, 9.4, 7.4], [22, -20, 9.2, 7.0], [-36, -24, 9.0, 7.0], [38, -23, 9.2, 7.0],
      [-15, -43, 10.0, 7.4], [16, -42, 9.8, 7.4],
    ];
    ctx.fillStyle = '#f5eee0';
    for (const [bx, bz, bw, bd] of buildings) {
      const [mx, my] = toMap(bx, bz);
      ctx.fillRect(mx - (bw * scale) / 2, my - (bd * scale) / 2, bw * scale, bd * scale);
    }

    const [fx, fy] = toMap(28.5, 31.5);
    ctx.strokeStyle = '#ffcb6b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(fx, fy, 4.5 * scale, 0, Math.PI * 2); ctx.stroke();
    const [lhx, lhy] = toMap(34, 48);
    ctx.fillStyle = '#eb6b5e';
    ctx.beginPath(); ctx.arc(lhx, lhy, 3.5, 0, Math.PI * 2); ctx.fill();

    for (const n of npcs) {
      const [nx, ny] = toMap(n.x, n.z);
      ctx.fillStyle = '#56d4ff';
      ctx.beginPath(); ctx.arc(nx, ny, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
    }

    const yaw = Math.atan2(dirX, -dirZ);
    const deg = ((yaw * 180) / Math.PI + 360) % 360;
    const cyclePx = 8 * 44;
    const offsetPx = -(cyclePx + (deg / 360) * cyclePx + 22);
    this.compassTrack.style.transform = `translateX(${offsetPx.toFixed(1)}px)`;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(yaw);
    ctx.fillStyle = '#ffe073';
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#203436'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }

  openCatalog() {
    if (this.catalogPanel) return;
    const root = document.getElementById('ui-root')!;
    const panel = document.createElement('div');
    panel.className = 'catalog-panel';
    for (const cat of Object.keys(CATEGORY_LABELS) as FurnitureCategory[]) {
      const title = document.createElement('div');
      title.className = 'catalog-cat';
      title.textContent = CATEGORY_LABELS[cat];
      panel.appendChild(title);
      const row = document.createElement('div');
      row.className = 'catalog-row';
      for (const item of CATALOG.filter((c) => c.category === cat)) {
        const btn = document.createElement('button');
        btn.className = 'catalog-item';
        btn.textContent = item.label;
        btn.addEventListener('click', () => {
          this.actions.beginPlace(item);
          this.setHint(`放置：${item.label} · 点击地面放置（可连续），切「删除」可点击删除`);
          for (const b of panel.querySelectorAll('.catalog-item')) b.classList.remove('picked');
          btn.classList.add('picked');
        });
        row.appendChild(btn);
      }
      panel.appendChild(row);
    }
    root.appendChild(panel);
    this.catalogPanel = panel;
  }

  closeCatalog() {
    this.catalogPanel?.remove();
    this.catalogPanel = null;
  }
}
