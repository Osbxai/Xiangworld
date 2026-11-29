import type { EditorMode } from '../building/BuildEditor';
import { CATALOG, CATEGORY_LABELS, type CatalogEntry, type FurnitureCategory } from '../building/FurnitureSystem';
import type { WeatherKind, RainKind, MicroWeatherKind } from '../systems/Weather';
import type { TimePreset } from '../systems/Lighting';

export type ViewPreset = 'courtyard' | 'living' | 'kitchen' | 'bedroom' | 'loft' | 'town' | 'tavern' | 'park' | 'beach' | 'roam';

const ICONS: Record<string, string> = {
  compass: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/></svg>',
  courtyard: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/></svg>',
  living: '<svg viewBox="0 0 24 24"><path d="M4 11V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M2 11h20v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5Z"/><path d="M5 18v2M19 18v2"/></svg>',
  kitchen: '<svg viewBox="0 0 24 24"><path d="M4 12h16v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6Z"/><path d="M7 12V8a5 5 0 0 1 10 0v4"/><path d="M12 4v1"/></svg>',
  bedroom: '<svg viewBox="0 0 24 24"><path d="M3 7v11M21 11v7M3 14h18"/><path d="M3 11h15a3 3 0 0 1 3 3"/><circle cx="7.5" cy="9" r="1.5"/></svg>',
  loft: '<svg viewBox="0 0 24 24"><path d="M3 19h5v-4h5v-4h5V7h3"/><path d="M3 19v-8l9-7 9 7"/></svg>',
  town: '<svg viewBox="0 0 24 24"><path d="M3 20h18"/><path d="M5 20V9l4-3 4 3v11"/><path d="M13 20v-7l3.5-2.5L20 13v7"/></svg>',
  tavern: '<svg viewBox="0 0 24 24"><path d="M6 4h12v6a6 6 0 0 1-12 0V4Z"/><path d="M18 6h2a2 2 0 0 1 0 4h-2"/><path d="M12 16v4M8 20h8"/></svg>',
  park: '<svg viewBox="0 0 24 24"><circle cx="12" cy="11" r="7"/><circle cx="12" cy="11" r="2"/><path d="M12 4v5M12 13v5M5 11h5M14 11h5"/><path d="m7 21 5-8 5 8"/></svg>',
  beach: '<svg viewBox="0 0 24 24"><path d="M2 17c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><path d="M2 20.5c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><path d="M12 12V5"/><path d="M6 9a6 6 0 0 1 12 0Z"/></svg>',
  roam: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><path d="m9 20 2-6 3 2v4"/><path d="m11 14-2-4 3-1 3 2"/></svg>',
  morning: '<svg viewBox="0 0 24 24"><path d="M12 4v2M4.9 10.9l1.4 1.4M19.1 10.9l-1.4 1.4M3 17h18"/><path d="M7 17a5 5 0 0 1 10 0"/></svg>',
  afternoon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2"/></svg>',
  dusk: '<svg viewBox="0 0 24 24"><path d="M12 10V4M3 17h18M7 17a5 5 0 0 1 10 0"/><path d="M6 20h12"/></svg>',
  night: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg>',
  sunny: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/></svg>',
  cloudy: '<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.8 9.2 3.8 3.8 0 0 0 7 18Z"/></svg>',
  rain: '<svg viewBox="0 0 24 24"><path d="M6.5 14.5h11a3.5 3.5 0 0 0 .4-6.97 5 5 0 0 0-9.6-.8A3.3 3.3 0 0 0 6.5 14.5Z"/><path d="m9 17-1 3M13 17l-1 3M17 17l-1 3"/></svg>',
  snow: '<svg viewBox="0 0 24 24"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/></svg>',
  wind: '<svg viewBox="0 0 24 24"><path d="M3 8h11a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3 12h15a2.5 2.5 0 1 1-2.5 2.5"/><path d="M3 16h8a2 2 0 1 1-2 2"/></svg>',
  build: '<svg viewBox="0 0 24 24"><path d="m14.5 5.5 4 4L8 20H4v-4L14.5 5.5Z"/><path d="m12 8 4 4"/></svg>',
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
  courtyard: '法式两层别墅 · 阳光庭院',
  living: '法式两层别墅 · 一楼壁炉客厅',
  kitchen: '法式两层别墅 · 乡村厨房',
  bedroom: '法式两层别墅 · 一楼阳光主卧',
  loft: '法式两层别墅 · 二楼大床房 / 浴室 / 书房',
  town: '海滨乡间小镇 · 喷泉广场',
  tavern: '海滨乡间小镇 · 橡木酒馆',
  park: '梦幻海滨游乐园 · 摩天轮与旋转木马',
  beach: '南海岸金色沙滩 · 可下海畅游',
  roam: '自由探索模式 · 开放小镇',
};

const HINTS: Record<string, string> = {
  courtyard: 'WASD / 鼠标左键平滑环绕 · 右上角可自由调节风力与 5 种雨景（含彩虹雨/雷阵雨）',
  living: '一楼客厅：靠近西墙石头壁炉按 E 可点火/熄火 · 按 E 坐沙发/扶手椅 · F 开关门窗',
  kitchen: '一楼厨房：靠近灶台按 E 做菜 · 靠近餐桌按 E 用餐/入座 · 按 F 开关门窗',
  bedroom: '一楼主卧：靠近大床按 E 躺下小憩 · 按 F 开关门窗 · 空格暂停/恢复鼠标跟随',
  loft: '二楼套房：按 E 躺法式四柱大床 / 在复古猫脚浴缸泡热水澡 / 书房阅读，还能去阳台看海',
  town: '小镇全景：切至「漫游」可推门逛精装邻居家与酒馆，与陆屿/林栖/沈知许/江逾白对话',
  tavern: '橡木酒馆：靠近调酒师林栖按 E 对话，走进酒馆体验全套高画质橡木桶与实木餐桌',
  park: '海滨游乐园：走近摩天轮按 E 登舱升空俯瞰海湾，也可以和魔术师江逾白聊天',
  beach: '金色海滨沙滩：WASD 漫步木栈道与细沙滩，直接往南涉水即可下海畅游，旁有摄影师沈知许',
  roam: '自由漫游：WASD 行走 · E 键壁炉点火/泡澡/躺床/做菜/乘摩天轮/NPC对话 · F 键开关门窗',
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
  private buildDrawer: HTMLElement;
  private buildToggleBtn: HTMLButtonElement;
  private hint: HTMLElement;
  private locSub: HTMLElement;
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

    const locCard = document.createElement('div');
    locCard.className = 'game-loc-card';
    locCard.innerHTML = `<div class="loc-emblem">${ICONS.compass}</div><div class="loc-meta"><div class="loc-title">乡筑 · COTTAGE TOWN</div><div class="loc-sub">${LOC_NAMES.courtyard}</div></div>`;
    this.locSub = locCard.querySelector('.loc-sub') as HTMLElement;
    root.appendChild(locCard);

    const envStack = document.createElement('div');
    envStack.className = 'game-env-stack';

    const envCluster = document.createElement('div');
    envCluster.className = 'hud-cluster';

    const suns: Array<[TimePreset, string]> = [
      ['morning', '晨'], ['afternoon', '午'], ['dusk', '暮'], ['night', '夜'],
    ];
    for (const [id, label] of suns) {
      const btn = document.createElement('button');
      btn.className = 'hud-btn';
      setBtnContent(btn, id, label);
      btn.addEventListener('click', () => {
        this.actions.sun(id);
        for (const [k, el] of this.sunBtns) el.classList.toggle('sun-active', k === id);
      });
      envCluster.appendChild(btn);
      this.sunBtns.set(id, btn);
    }
    this.sunBtns.get('afternoon')?.classList.add('sun-active');

    const sepW = document.createElement('div');
    sepW.className = 'hud-sep';
    envCluster.appendChild(sepW);

    const weathers: Array<[WeatherKind, string]> = [
      ['sunny', '晴'], ['cloudy', '阴'], ['rain', '雨'], ['snow', '雪'],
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
      envCluster.appendChild(btn);
      this.weatherBtns.set(id, btn);
    }
    this.weatherBtns.get('sunny')?.classList.add('active');

    // 自由风力无级调节滑块（0% ~ 100%）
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
    envCluster.appendChild(windWrap);

    this.microBtn = document.createElement('button');
    this.microBtn.className = 'hud-btn';
    setBtnContent(this.microBtn, null, MICRO_CYCLE[0].label);
    this.microBtn.addEventListener('click', () => {
      this.microIdx = (this.microIdx + 1) % MICRO_CYCLE.length;
      const cur = MICRO_CYCLE[this.microIdx];
      setBtnContent(this.microBtn, null, cur.label);
      this.microBtn.classList.toggle('active', cur.id !== 'breeze');
      this.actions.microWeather(cur.id);
      this.setHint(`已切换氛围特效：${cur.label}`);
    });
    envCluster.appendChild(this.microBtn);

    const sepB = document.createElement('div');
    sepB.className = 'hud-sep';
    envCluster.appendChild(sepB);

    this.buildToggleBtn = document.createElement('button');
    this.buildToggleBtn.className = 'hud-btn';
    setBtnContent(this.buildToggleBtn, 'build', '装修');
    this.buildToggleBtn.addEventListener('click', () => {
      const open = this.buildDrawer.classList.toggle('open');
      this.buildToggleBtn.classList.toggle('active', open);
      if (!open) this.closeCatalog();
    });
    envCluster.appendChild(this.buildToggleBtn);
    envStack.appendChild(envCluster);

    // 5 种雨景二级选择条（小雨 / 太阳雨 / 彩虹雨 / 暴雨 / 雷阵雨）
    this.rainSubbar = document.createElement('div');
    this.rainSubbar.className = 'rain-subbar';
    for (const r of RAIN_MODES) {
      const btn = document.createElement('button');
      btn.className = 'hud-btn';
      btn.textContent = r.label;
      btn.addEventListener('click', () => {
        this.actions.rainKind(r.id);
        for (const [k, el] of this.rainBtns) el.classList.toggle('active', k === r.id);
        for (const [k, el] of this.weatherBtns) el.classList.toggle('active', k === 'rain');
        this.setHint(
          r.id === 'rainbow'
            ? '已切换为「彩虹雨」：抬头看南面海湾天际，双层彩虹弧已升起！'
            : r.id === 'thunder'
              ? '已切换为「雷阵雨」：倾盆大雨伴随划破夜空的闪电，快回客厅点亮壁炉吧'
              : `已切换雨景模式：${r.label}`,
        );
      });
      this.rainSubbar.appendChild(btn);
      this.rainBtns.set(r.id, btn);
    }
    this.rainBtns.get('drizzle')?.classList.add('active');
    envStack.appendChild(this.rainSubbar);

    this.buildDrawer = document.createElement('div');
    this.buildDrawer.className = 'build-drawer';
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
      this.buildDrawer.appendChild(el);
      this.buildBtns.set(b.mode as string, el);
    }
    envStack.appendChild(this.buildDrawer);
    root.appendChild(envStack);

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
