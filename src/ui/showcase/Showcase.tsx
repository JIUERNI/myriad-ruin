import { useCallback, useRef, useState } from 'react';
import '../styles';
import './showcase.css';
import {
  ALL_ICON_NAMES,
  Icon,
  IconSpriteSheet,
  ProceduralCanvas,
  renderInkWash,
  renderStippleMap,
  renderWoodcutBackdrop,
} from '../art';
import {
  Button,
  CheckPanel,
  HandFan,
  HudBar,
  InkMeter,
  NarrativeStream,
  Panel,
  PaperCard,
  PaperList,
  Seal,
  Slot,
  ToastStack,
  Toggle,
  useToast,
  type HandCardData,
  type PaperListItem,
} from '../components';
import { animateCardDiscard, animateCardFlip, animateStageFeedback, PageTransition } from '../motion';
import { ScreenPreviewer } from './ScreenPreviewer';
import { PREVIEW_SCREENS, type PreviewScreenId } from './screenList';

type HeroMode = 'archway' | 'alley' | 'map';
type SpriteBg = 'checker' | 'paper' | 'dark';

const INITIAL_HAND: HandCardData[] = [
  {
    id: 'h1',
    title: '暗访旧档',
    badge: '行动',
    cardType: 'action',
    seed: 'act-archive',
    description: '入夜借灯翻检旧律司残卷，寻觅城门盘查之隙。',
    effectText: '智力检定 · 线索 +1',
  },
  {
    id: 'h2',
    title: '铜骨义指',
    badge: '器物',
    cardType: 'item',
    subtype: 'chip',
    seed: 'item-finger',
    description: '义体坊匠人遗留的细巧铜节，可撬暗锁。',
    effectText: '体魄 +2 · 暴露 +2',
  },
  {
    id: 'h3',
    title: '影 · 暗牌',
    badge: '暗牌',
    cardType: 'dark',
    surface: 'burned',
    seed: 'dark-shadow',
    description: '第四月起无判定塞入势力牌堆，悄然滋长污染。',
    effectText: '塞入暴露 +2 · 顶/中/底 ×1.5/1.0/0.6',
  },
  {
    id: 'h4',
    title: '沈停云',
    badge: '人物',
    cardType: 'person',
    seed: 'person-shen',
    description: '槐树驿旧掌柜，熟谙坊巷暗道与官仓账目。',
    effectText: '可委派至势力 · 声望 +1',
  },
  {
    id: 'h5',
    title: '南天巡察',
    badge: '明牌',
    cardType: 'faction_face_up',
    faction: 'nantianmen',
    seed: 'fac-ntm-1',
    description: '重檐天门下传出的冷令，本月街市盘查趋严。',
    effectText: '可暂存干预 · 警觉 +1',
  },
];

const LIST_ITEMS: PaperListItem[] = [
  { id: 'i1', title: '旧木匣', subtitle: '器物 · 尚未使用', statusText: 'AVAILABLE', icon: 'box', state: 'available' },
  { id: 'i2', title: '残缺账簿', subtitle: '已于本月核验', statusText: 'USED', icon: 'book', state: 'used' },
  { id: 'i3', title: '沈停云', subtitle: '槐树驿 · 关键人物', statusText: '已选', icon: 'person', iconShape: 'round' },
  { id: 'i4', title: '城门盘查 · 暴露警讯', subtitle: '南天门巡检逼近', statusText: 'WARNING', state: 'warning' },
  { id: 'i5', title: 'EMPTY', state: 'empty' },
];

const NARRATIVE_CHAPTERS = [
  {
    title: '卷一 · 壬寅年冬',
    speaker: '旧案卷宗',
    seal: '卷',
    meta: 'MONTH 01 // OPENING',
    lines: [
      '阴云低垂在牌楼飞檐之上，城垣下的石板路浸着隔夜寒霜。',
      '你袖中尚存三枚未署名的行动纸牌，以及一封来自槐树驿的火漆残信。',
      '四方势力各怀鬼胎——在暴露触顶之前，步步落子皆须斟酌成算。',
    ],
  },
  {
    title: '卷二 · 槐树驿夜话',
    speaker: '沈停云',
    seal: '沈',
    meta: 'MONTH 04 // DARK DECK',
    lines: [
      '「第四月起，暗牌不必经由检定，便可顺势塞入各方牌堆。」',
      '「塞于顶层污染最烈（×1.5），沉于底层最为隐蔽（×0.6）；切记留神『壳』字暗牌。」',
      '灯芯噼啪一跳，纸面焦边在案头投下狭长墨影。',
    ],
  },
];

function parseInitialScreenFromHash(): { mode: 'kit' | 'screens'; screen: PreviewScreenId; clean: boolean } {
  if (typeof window === 'undefined') return { mode: 'kit', screen: 'GameMap', clean: false };
  const hash = window.location.hash;
  const match = hash.match(/^#showcase\/screens(?:\/([A-Za-z0-9_-]+))?(\?clean=1)?/);
  if (!match) return { mode: 'kit', screen: 'GameMap', clean: false };
  const requested = match[1];
  const found = PREVIEW_SCREENS.find((s) => s.id === requested);
  return {
    mode: 'screens',
    screen: found?.id ?? 'GameMap',
    clean: Boolean(match[2]),
  };
}

export function Showcase() {
  const initialHash = parseInitialScreenFromHash();
  const [viewMode, setViewMode] = useState<'kit' | 'screens'>(initialHash.mode);
  const { items: toasts, push: pushToast, dismiss: dismissToast } = useToast();

  // 00 Hero mode
  const [heroMode, setHeroMode] = useState<HeroMode>('archway');

  // 01 Switches
  const [musicOn, setMusicOn] = useState(true);
  const [reducedHint, setReducedHint] = useState(false);

  // 02 HUD, InkMeters & CheckPanel
  const [attrs, setAttrs] = useState({ physique: 12, intellect: 9, sorcery: 6, prestige: 3 });
  const [exposure, setExposure] = useState(47);
  const [reason, setReason] = useState(7);
  const [erosion, setErosion] = useState(2);
  const [momentum, setMomentum] = useState(64);
  const [checkDifficulty, setCheckDifficulty] = useState(8);

  // 03 Narrative & Transition
  const [chapterIdx, setChapterIdx] = useState(0);
  const [narrativeMaterial, setNarrativeMaterial] = useState<'paper' | 'dark'>('paper');
  const [transitionMode, setTransitionMode] = useState<'ink' | 'scroll'>('ink');
  const [streamKey, setStreamKey] = useState(1);

  // 04 Slots, List & HandFan Drag
  const [handCards, setHandCards] = useState<HandCardData[]>(INITIAL_HAND);
  const [selectedCardId, setSelectedCardId] = useState<string | null>('h1');
  const [hoveredSlotId, setHoveredSlotId] = useState<string | null>(null);
  const [stagedInSlotA, setStagedInSlotA] = useState<HandCardData | null>(null);
  const [stagedInSlotB, setStagedInSlotB] = useState<HandCardData | null>(null);
  const [dealTrigger, setDealTrigger] = useState(0);
  const [shuffleTrigger, setShuffleTrigger] = useState(0);
  const [selectedListId, setSelectedListId] = useState<string>('i3');

  const slotARef = useRef<HTMLDivElement | null>(null);
  const slotBRef = useRef<HTMLDivElement | null>(null);

  // 05 Procedural art demos
  const [burnSeed, setBurnSeed] = useState(505);
  const [flipBack, setFlipBack] = useState(false);
  const [sealStampKey, setSealStampKey] = useState(0);
  const flipCardRef = useRef<HTMLDivElement | null>(null);
  const discardCardRef = useRef<HTMLDivElement | null>(null);

  // 06 Sprite sheet bg
  const [spriteBg, setSpriteBg] = useState<SpriteBg>('checker');

  const drawHero = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      if (heroMode === 'map') {
        renderStippleMap(ctx, w, h, { seed: 8848 });
      } else {
        renderWoodcutBackdrop(ctx, w, h, { seed: 2026, variant: heroMode });
      }
    },
    [heroMode],
  );

  const drawInkBlack = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) =>
      renderInkWash(ctx, w, h, { seed: 'wash-ink-v2', tint: 'ink', darkGround: false }),
    [],
  );
  const drawInkVermilion = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) =>
      renderInkWash(ctx, w, h, { seed: 'wash-red-v2', tint: 'vermilion', darkGround: false }),
    [],
  );
  const drawInkAzurite = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) =>
      renderInkWash(ctx, w, h, { seed: 'wash-blue-v2', tint: 'azurite', darkGround: false }),
    [],
  );

  const stageCardToSlot = (slotId: string, card: HandCardData) => {
    if (slotId === 'slot-locked') {
      animateStageFeedback(slotBRef.current, 'reject');
      pushToast('该槽位已锁闭，无法置入', 'danger');
      return;
    }
    if (slotId === 'slot-a') {
      setStagedInSlotA(card);
      animateStageFeedback(slotARef.current, 'stage');
      pushToast(`已暂存「${card.title}」至地点主槽`);
    } else if (slotId === 'slot-b') {
      setStagedInSlotB(card);
      animateStageFeedback(slotBRef.current, 'stage');
      pushToast(`已暂存「${card.title}」至势力干预槽`);
    }
  };

  const handleSlotClick = (slotId: 'slot-a' | 'slot-b') => {
    const current = slotId === 'slot-a' ? stagedInSlotA : stagedInSlotB;
    if (current) {
      if (slotId === 'slot-a') setStagedInSlotA(null);
      else setStagedInSlotB(null);
      pushToast(`已取回「${current.title}」回手牌`);
      return;
    }
    const card = handCards.find((c) => c.id === selectedCardId);
    if (!card) {
      pushToast('请先点选或拖拽一张手牌');
      return;
    }
    stageCardToSlot(slotId, card);
  };

  const handleCommitStaged = () => {
    if (!stagedInSlotA && !stagedInSlotB) {
      pushToast('当前无暂存卡牌可提交');
      return;
    }
    if (stagedInSlotA) animateStageFeedback(slotARef.current, 'commit');
    if (stagedInSlotB) animateStageFeedback(slotBRef.current, 'commit');
    setSealStampKey((k) => k + 1);
    pushToast('落子已提交 · 盖印入卷');
    setStagedInSlotA(null);
    setStagedInSlotB(null);
  };

  const chapter = NARRATIVE_CHAPTERS[chapterIdx] ?? NARRATIVE_CHAPTERS[0]!;

  if (viewMode === 'screens') {
    return (
      <>
        <IconSpriteSheet />
        <ScreenPreviewer
          initialScreen={initialHash.screen}
          cleanViewport={initialHash.clean}
          onBackToKit={() => setViewMode('kit')}
        />
      </>
    );
  }

  return (
    <>
      <IconSpriteSheet />

      <header className="fs-sc-topbar">
        <div className="fs-sc-topbar__inner">
          <a className="fs-sc-brand" href="#showcase">
            <Seal text="繁" size="sm" />
            <span>繁生千相 · 设计系统与程序化美术 Showcase</span>
          </a>
          <nav className="fs-sc-nav">
            <a href="#sc-hero">主景与舆图</a>
            <a href="#sc-controls">按钮与窗板</a>
            <a href="#sc-hud">HUD 与检定</a>
            <a href="#sc-narrative">叙事与转场</a>
            <a href="#sc-hand">手牌拖拽</a>
            <a href="#sc-art">程序化美术</a>
            <a href="#sc-sprites">字阶与精灵</a>
            <Button
              variant="paper"
              onClick={() => setViewMode('screens')}
              style={{ height: 28, padding: '0 12px', fontSize: '0.76rem' }}
            >
              12 页视觉稿预览
            </Button>
          </nav>
        </div>
      </header>

      <main className="fs-sc-container">
        {/* ==================== 00 HERO & STIPPLE MAP ==================== */}
        <section id="sc-hero" className="fs-sc-section" style={{ paddingTop: 28 }}>
          <div className="fs-sc-head">
            <div>
              <div className="fs-sc-kicker">00 / WOODCUT BACKDROP &amp; STIPPLE MAPWORLD</div>
              <h1 className="fs-sc-title">主界面木刻版画与点刻地图底图</h1>
              <p className="fs-sc-sub">
                Canvas 2D 确定性 seed + devicePixelRatio + 离屏缓存。严格暗绢底纹、冷光柱、0px 直角双线宽按钮与全幅唯一朱印。
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="small" active={heroMode === 'archway'} onClick={() => setHeroMode('archway')}>
                牌楼古城
              </Button>
              <Button variant="small" active={heroMode === 'alley'} onClick={() => setHeroMode('alley')}>
                夜间坊巷
              </Button>
              <Button variant="small" active={heroMode === 'map'} onClick={() => setHeroMode('map')}>
                点刻地图
              </Button>
            </div>
          </div>

          <div className="fs-sc-hero">
            <ProceduralCanvas
              cacheKey={`hero-${heroMode}-2026`}
              width={1280}
              height={720}
              draw={drawHero}
              className="fs-sc-hero__canvas"
            />
            {heroMode !== 'map' ? (
              <div className="fs-sc-hero__menu">
                <Button variant="wide" onClick={() => pushToast('进入新局 · 壬寅年冬')}>
                  开始新局
                </Button>
                <Button variant="wide" onClick={() => pushToast('载入旧档 · 槐树驿残卷')}>
                  继续旧档
                </Button>
                <Button variant="wide" onClick={() => pushToast('打开卷宗设置')}>
                  卷宗设置
                </Button>
                <Button variant="wide" onClick={() => pushToast('繁生千相 · Web 迁移视觉基准')}>
                  制作名录
                </Button>
              </div>
            ) : null}
            <div className="fs-sc-hero__caption">
              CANVAS 2D PROCEDURAL // MODE: {heroMode.toUpperCase()} · SEED 2026 · DPR CACHED
            </div>
          </div>
        </section>

        {/* ==================== 01 BUTTONS, TOGGLES & PANELS ==================== */}
        <section id="sc-controls" className="fs-sc-section">
          <div className="fs-sc-head">
            <div>
              <div className="fs-sc-kicker">01 / CONTROLS &amp; DUAL-MATERIAL SURFACES</div>
              <h2 className="fs-sc-title">按钮家族、开关与双材质窗板</h2>
              <p className="fs-sc-sub">
                统一收拢原 HTML 散落 rgba Token；通过 <code>data-material=&quot;dark|paper&quot;</code> 无缝切换暗绢织纹与旧宣纸底板。
              </p>
            </div>
          </div>

          <div className="fs-sc-row" style={{ marginBottom: 24 }}>
            <div className="fs-sc-col">
              <Button onClick={() => pushToast('默认按钮触发')}>默认按钮</Button>
              <span className="fs-sc-cap">default</span>
            </div>
            <div className="fs-sc-col">
              <Button visualState="hover" onClick={() => pushToast('悬停反相态')}>
                SETTING
              </Button>
              <span className="fs-sc-cap">hover 反相</span>
            </div>
            <div className="fs-sc-col">
              <Button visualState="pressed" onClick={() => pushToast('按压沉压态')}>
                PRESSED
              </Button>
              <span className="fs-sc-cap">pressed</span>
            </div>
            <div className="fs-sc-col">
              <Button disabled>DISABLED</Button>
              <span className="fs-sc-cap">disabled</span>
            </div>
            <div className="fs-sc-col">
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="small" onClick={() => pushToast('确认 OK')}>
                  OK
                </Button>
                <Button variant="small" onClick={() => pushToast('取消 CANCEL')}>
                  CANCEL
                </Button>
              </div>
              <span className="fs-sc-cap">small</span>
            </div>
            <div className="fs-sc-col">
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="text" onClick={() => pushToast('已存档')}>
                  SAVE
                </Button>
                <Button variant="text" active onClick={() => pushToast('已存档')}>
                  SAVE
                </Button>
              </div>
              <span className="fs-sc-cap">text</span>
            </div>
            <div className="fs-sc-col">
              <Button variant="danger" onClick={() => pushToast('不可逆危险操作', 'danger')}>
                DELETE
              </Button>
              <span className="fs-sc-cap">danger 朱红</span>
            </div>
            <div className="fs-sc-col">
              <Button variant="paper" onClick={() => pushToast('已使用器物')}>
                USE
              </Button>
              <span className="fs-sc-cap">paper 绢纸</span>
            </div>
            <div className="fs-sc-col">
              <div style={{ display: 'flex', gap: 12 }}>
                <Toggle checked={musicOn} onChange={setMusicOn} label={musicOn ? '乐声 ON' : '乐声 OFF'} />
                <Toggle checked={reducedHint} onChange={setReducedHint} label="朱印标" vermilion />
              </div>
              <span className="fs-sc-cap">Toggle</span>
            </div>
          </div>

          <div className="fs-sc-grid-3">
            <Panel
              material="dark"
              variant="modal"
              kicker="MAIN MODAL // data-material=dark"
              title="暗绢双线回纹主窗"
              divider
              style={{ minHeight: 210 }}
              footer={
                <>
                  <span className="fs-mono" style={{ fontSize: '0.7rem', opacity: 0.56 }}>
                    1px 嵌套双线 + 四角回纹
                  </span>
                  <Button variant="small" onClick={() => pushToast('主窗确认')}>
                    确认
                  </Button>
                </>
              }
            >
              <p style={{ opacity: 0.78 }}>
                承载模态确认、二级势力菜单与局内详情页。严守 0px 直角与暗绢织纹，无弥散外投影。
              </p>
            </Panel>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 14 }}>
                <Panel material="dark" variant="header" title="标题中窗" divider style={{ minHeight: 120 }}>
                  <span style={{ fontSize: '0.78rem', opacity: 0.65 }}>菱结分隔线</span>
                </Panel>
                <Panel material="dark" variant="tooltip" kicker="TOOLTIP" style={{ minHeight: 120 }}>
                  <span style={{ fontSize: '0.78rem', opacity: 0.72 }}>悬停释义提示窗</span>
                </Panel>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div className="fs-structural-slot">结构槽 · 基准状态</div>
                <div className="fs-structural-slot">结构槽 · 基准状态</div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Panel
                material="paper"
                variant="sheet"
                kicker="SILK SHEET"
                title="绢纸卷宗底"
                style={{ minHeight: 126 }}
              >
                <span style={{ fontSize: '0.78rem', opacity: 0.78 }}>承载叙事长文、月报摘要与档案。</span>
              </Panel>
              <Panel material="paper" variant="notepad" kicker="NOTE PAD" style={{ minHeight: 70 }}>
                <span style={{ fontSize: '0.76rem' }}>便笺短注底板</span>
              </Panel>
            </div>
          </div>
        </section>

        {/* ==================== 02 HUD, INK METERS & CHECK PANEL ==================== */}
        <section id="sc-hud" className="fs-sc-section">
          <div className="fs-sc-head">
            <div>
              <div className="fs-sc-kicker">02 / HUD, INK PRESSURE METERS &amp; FORMULA CHECK</div>
              <h2 className="fs-sc-title">HUD 数值栏、墨色压力槽与无骰子公式检定</h2>
              <p className="fs-sc-sub">
                补齐原 HTML 缺失的四大压力槽（理智 0–10 / 侵蚀 0–5 / 暴露 0–90 / 势 0–100）及 <code>50% + (属性 − 难度) × 10%</code> 检定揭晓面板。
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button
                variant="small"
                onClick={() => setAttrs((a) => ({ ...a, intellect: Math.min(20, a.intellect + 1) }))}
              >
                智力 +1
              </Button>
              <Button variant="small" onClick={() => setReason((r) => (r <= 1 ? 10 : r - 1))}>
                理智 -1
              </Button>
              <Button variant="small" onClick={() => setErosion((e) => (e >= 5 ? 0 : e + 1))}>
                侵蚀 +1
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  const next = Math.min(90, exposure + 8);
                  setExposure(next);
                  pushToast(`暴露上升至 ${next}/90`, 'danger');
                }}
              >
                暴露 +8（震动脉冲）
              </Button>
              <Button
                variant="small"
                onClick={() => {
                  setExposure(Math.max(0, exposure - 10));
                  setMomentum((m) => Math.min(100, m + 9));
                }}
              >
                洗白 -10 / 势 +9
              </Button>
            </div>
          </div>

          <HudBar
            attributes={[
              { label: '体魄', value: attrs.physique },
              { label: '智力', value: attrs.intellect },
              { label: '仙术', value: attrs.sorcery },
              { label: '声望', value: attrs.prestige },
            ]}
            exposure={exposure}
            resources={[
              { id: 'money', label: '银钱', value: 35, icon: 'money' },
              { id: 'clue', label: '线索', value: 4, icon: 'clue' },
              { id: 'dark', label: '暗牌', value: '2/3', icon: 'dark-card' },
            ]}
            className="fs-sc-hud-mb"
          />

          <div className="fs-sc-grid-2" style={{ marginTop: 22 }}>
            <Panel material="dark" title="四大压力与态势槽" kicker="INK METERS // 0PX SEGMENTED GAUGE" divider>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <InkMeter preset="reason" value={reason} />
                <InkMeter preset="erosion" value={erosion} />
                <InkMeter preset="exposure" value={exposure} />
                <InkMeter preset="momentum" value={momentum} />
              </div>
            </Panel>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <CheckPanel
                title="旧律司潜入检定"
                attrName="智力"
                attrValue={attrs.intellect}
                difficulty={checkDifficulty}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.6 }}>
                  调校检定难度观察概率刻尺（5%–95% 钳位）
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button variant="small" onClick={() => setCheckDifficulty((d) => Math.max(1, d - 1))}>
                    难度 -1
                  </Button>
                  <Button variant="small" onClick={() => setCheckDifficulty((d) => Math.min(20, d + 1))}>
                    难度 +1
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 03 NARRATIVE STREAM & PAGE TRANSITION ==================== */}
        <section id="sc-narrative" className="fs-sc-section">
          <div className="fs-sc-head">
            <div>
              <div className="fs-sc-kicker">03 / NARRATIVE STREAM &amp; PAGE TRANSITION</div>
              <h2 className="fs-sc-title">叙事对话文本流与墨晕 / 卷轴转场</h2>
              <p className="fs-sc-sub">逐字显现并支持点击速览；可切换暗绢/绢纸双材质与水墨/卷轴两种页面转场。</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button
                variant="small"
                onClick={() => setNarrativeMaterial((m) => (m === 'paper' ? 'dark' : 'paper'))}
              >
                切换材质：{narrativeMaterial === 'paper' ? '绢纸' : '暗绢'}
              </Button>
              <Button
                variant="small"
                onClick={() => {
                  const nextMode = transitionMode === 'ink' ? 'scroll' : 'ink';
                  setTransitionMode(nextMode);
                  setChapterIdx((i) => (i + 1) % NARRATIVE_CHAPTERS.length);
                  setStreamKey((k) => k + 1);
                }}
              >
                切章并演示转场（当前：{transitionMode === 'ink' ? '水墨' : '卷轴'}）
              </Button>
              <Button variant="small" onClick={() => setStreamKey((k) => k + 1)}>
                重播逐字显现
              </Button>
            </div>
          </div>

          <PageTransition transitionKey={`${chapterIdx}-${transitionMode}`} mode={transitionMode}>
            <NarrativeStream
              material={narrativeMaterial}
              speaker={`${chapter.title} · ${chapter.speaker}`}
              speakerSeal={chapter.seal}
              meta={chapter.meta}
              lines={chapter.lines}
              streamKey={streamKey}
              actions={
                <>
                  <Button
                    variant={narrativeMaterial === 'paper' ? 'paper' : 'small'}
                    onClick={() => {
                      setChapterIdx((i) => (i + 1) % NARRATIVE_CHAPTERS.length);
                      setStreamKey((k) => k + 1);
                    }}
                  >
                    翻阅下页
                  </Button>
                </>
              }
            />
          </PageTransition>
        </section>

        {/* ==================== 04 SLOTS, LIST & SPRING-DRAG HAND FAN ==================== */}
        <section id="sc-hand" className="fs-sc-section">
          <div className="fs-sc-head">
            <div>
              <div className="fs-sc-kicker">04 / SLOTS, LIST INSPECTOR &amp; GODOT SPRING-DRAG HAND FAN</div>
              <h2 className="fs-sc-title">四态卡槽、绢纸列表与二阶弹簧阻尼手牌扇形区</h2>
              <p className="fs-sc-sub">
                拖拽任意手牌体验从 <code>card.gd</code> 直译的临界阻尼跟随、速度倾角与布料挤压；拖至上方槽位松手即可暂存，或点选后点击槽位提交。
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="small" onClick={() => setDealTrigger((t) => t + 1)}>
                发牌动效
              </Button>
              <Button variant="small" onClick={() => setShuffleTrigger((t) => t + 1)}>
                洗牌动效
              </Button>
              <Button
                variant="small"
                onClick={() => {
                  setHandCards(INITIAL_HAND);
                  setStagedInSlotA(null);
                  setStagedInSlotB(null);
                  setDealTrigger((t) => t + 1);
                }}
              >
                重置手牌
              </Button>
              <Button variant="paper" onClick={handleCommitStaged}>
                确认提交落子
              </Button>
            </div>
          </div>

          <div className="fs-sc-grid-play">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <Slot
                  ref={slotARef}
                  slotId="slot-a"
                  state={stagedInSlotA ? 'filled' : 'empty'}
                  dropState={hoveredSlotId === 'slot-a' ? 'valid' : 'none'}
                  title={stagedInSlotA ? `已暂存 · ${stagedInSlotA.title}` : '地点行动槽'}
                  prompt={stagedInSlotA ? '点击取回手牌' : '拖入或点击置入'}
                  onClick={() => handleSlotClick('slot-a')}
                />
                <Slot
                  ref={slotBRef}
                  slotId="slot-b"
                  state={stagedInSlotB ? 'filled' : 'hover-place'}
                  dropState={hoveredSlotId === 'slot-b' ? 'valid' : 'none'}
                  title={stagedInSlotB ? `已暂存 · ${stagedInSlotB.title}` : '明牌干预槽'}
                  prompt={stagedInSlotB ? '点击取回手牌' : '朱色 6% 浅底可置入态'}
                  onClick={() => handleSlotClick('slot-b')}
                />
                <Slot
                  state="filled"
                  title="已落定 · 暗访旧档"
                  prompt="本月已结算行动"
                  onClick={() => pushToast('本月已结算槽位只读')}
                />
                <Slot
                  slotId="slot-locked"
                  state="locked"
                  dropState={hoveredSlotId === 'slot-locked' ? 'invalid' : 'none'}
                  title="未解锁槽位"
                  prompt="需声望 ≥ 5 开启"
                />
              </div>

              <Panel material="dark" variant="tooltip" style={{ padding: '12px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: '0.8rem', opacity: 0.78 }}>
                    当前选中手牌：
                    <strong style={{ color: 'var(--fs-amber)', marginLeft: 4 }}>
                      {handCards.find((c) => c.id === selectedCardId)?.title ?? '无'}
                    </strong>
                    （提示：拖拽时按 ESC 可取消回弹）
                  </span>
                  <Seal text="落子" size="sm" stampKey={sealStampKey} />
                </div>
              </Panel>
            </div>

            <PaperList
              items={LIST_ITEMS}
              selectedId={selectedListId}
              onSelect={(item) => {
                setSelectedListId(item.id);
                pushToast(`选中卷宗项：${item.title}`);
              }}
            />
          </div>

          <div style={{ marginTop: 18 }}>
            <HandFan
              cards={handCards}
              selectedId={selectedCardId}
              onSelectCard={(id) => setSelectedCardId(id)}
              onHoverSlot={(slotId) => setHoveredSlotId(slotId)}
              onDropOnSlot={(slotId, card) => stageCardToSlot(slotId, card)}
              dealTrigger={dealTrigger}
              shuffleTrigger={shuffleTrigger}
            />
          </div>
        </section>

        {/* ==================== 05 PROCEDURAL ART GALLERY ==================== */}
        <section id="sc-art" className="fs-sc-section">
          <div className="fs-sc-head">
            <div>
              <div className="fs-sc-kicker">05 / PROCEDURAL CARD ILLUSTRATIONS, BURNED CARDS, INK &amp; SEALS</div>
              <h2 className="fs-sc-title">程序化版画插画、焦边撕裂卡、水墨晕染与朱砂篆印</h2>
              <p className="fs-sc-sub">
                所有白盒卡牌插画均按 <code>(cardType, subtype, faction, seed)</code> 生成唯一风格版画；支持翻牌、弃牌与重绘交互演示。
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="small" onClick={() => setBurnSeed((s) => s + 17)}>
                重随焦边 Seed ({burnSeed})
              </Button>
              <Button
                variant="small"
                onClick={() => {
                  void animateCardFlip(flipCardRef.current, () => setFlipBack((b) => !b));
                }}
              >
                翻牌动效
              </Button>
              <Button
                variant="small"
                onClick={() => {
                  const anim = animateCardDiscard(discardCardRef.current);
                  anim?.finished.then(() => anim.cancel()).catch(() => undefined);
                }}
              >
                弃牌动效
              </Button>
              <Button variant="danger" onClick={() => setSealStampKey((k) => k + 1)}>
                盖下朱印
              </Button>
            </div>
          </div>

          <div className="fs-sc-cards-gallery" style={{ marginBottom: 24 }}>
            <PaperCard
              ref={flipCardRef}
              title="义体考绩"
              badge="义体"
              cardType="faction_face_up"
              faction="yiti"
              seed="fac-yiti"
              visualState={flipBack ? 'back' : 'default'}
              description="铜骨关节与发条版画纹样。"
              effectText="点击上方「翻牌动效」测试"
            />
            <PaperCard
              title="旧律断案"
              badge="旧律"
              cardType="faction_face_up"
              faction="jiulv"
              seed="fac-jiulv"
              description="法度天平与简牍木刻。"
              effectText="警觉 +1"
            />
            <PaperCard
              title="圣所秘录"
              badge="圣所"
              cardType="faction_face_up"
              faction="data_sanctum"
              seed="fac-sanctum"
              description="石青六角阵与算筹刻纹。"
              effectText="仙术检定 +10%"
            />
            <PaperCard
              title="镇魂朱符"
              badge="符箓"
              cardType="item"
              subtype="charm"
              seed="item-charm"
              visualState="selected"
              description="选中态微赭金高亮边。"
              effectText="理智 +2"
            />
            <PaperCard
              title="城门盘查"
              badge="事件"
              cardType="event"
              seed="evt-patrol-1"
              description="斜雨长戈巡城木刻，触发月末危机响应。"
              effectText="暴露 +4 或智检避锋"
            />
            <PaperCard
              ref={discardCardRef}
              title="焦边残卷"
              badge="暗牌"
              surface="burned"
              cardType="dark"
              seed={burnSeed}
              description="Canvas 程序化烧边、折痕与墨渍。"
              effectText="点击「弃牌动效」演示"
            />
            <PaperCard
              title="卡背回纹"
              surface="burned"
              visualState="back"
              seed={burnSeed}
            />
            <PaperCard
              title="撕裂暗牌"
              badge="Bursted"
              surface="burned"
              visualState="bursted"
              cardType="dark"
              seed={burnSeed + 3}
              description="纵贯焦黑裂缝与余烬。"
            />
          </div>

          <div className="fs-sc-grid-2">
            <Panel material="dark" title="程序化水墨晕染（墨 / 朱 / 石青）" kicker="INK WASH BLOOM">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <ProceduralCanvas
                  cacheKey="ink-wash-dark"
                  width={180}
                  height={110}
                  draw={drawInkBlack}
                  style={{ width: '100%', height: 110, border: '1px solid var(--fs-border-inner)' }}
                />
                <ProceduralCanvas
                  cacheKey="ink-wash-vermilion"
                  width={180}
                  height={110}
                  draw={drawInkVermilion}
                  style={{ width: '100%', height: 110, border: '1px solid var(--fs-border-inner)' }}
                />
                <ProceduralCanvas
                  cacheKey="ink-wash-azurite"
                  width={180}
                  height={110}
                  draw={drawInkAzurite}
                  style={{ width: '100%', height: 110, border: '1px solid var(--fs-border-inner)' }}
                />
              </div>
            </Panel>

            <Panel material="dark" title="朱砂肌理篆印与三规格印信" kicker="CINNABAR SEALS & STAMP">
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', gap: 16, paddingTop: 10 }}>
                <div className="fs-sc-col">
                  <Seal text="繁" size="xs" stampKey={sealStampKey} />
                  <span className="fs-sc-cap">xs</span>
                </div>
                <div className="fs-sc-col">
                  <Seal text="繁生" size="sm" stampKey={sealStampKey} />
                  <span className="fs-sc-cap">sm</span>
                </div>
                <div className="fs-sc-col">
                  <Seal text="候" size="md" variant="outline" stampKey={sealStampKey} />
                  <span className="fs-sc-cap">outline</span>
                </div>
                <div className="fs-sc-col">
                  <Seal text="繁生千相" size="md" variant="cinnabar" seed="seal-md" stampKey={sealStampKey} />
                  <span className="fs-sc-cap">cinnabar md</span>
                </div>
                <div className="fs-sc-col">
                  <Seal text="繁生千相" size="lg" variant="cinnabar" seed="seal-lg" stampKey={sealStampKey} />
                  <span className="fs-sc-cap">cinnabar lg</span>
                </div>
              </div>
            </Panel>
          </div>
        </section>

        {/* ==================== 06 TYPOGRAPHY & SVG SYMBOL SPRITE ==================== */}
        <section id="sc-sprites" className="fs-sc-section">
          <div className="fs-sc-head">
            <div>
              <div className="fs-sc-kicker">06 / TYPOGRAPHY HIERARCHY &amp; SVG SYMBOL SPRITE SHEET</div>
              <h2 className="fs-sc-title">七级宋体字阶与 23 枚 SVG Symbol 精灵表</h2>
              <p className="fs-sc-sub">
                所有图标通过单一 <code>&lt;IconSpriteSheet /&gt;</code> 的 <code>&lt;symbol&gt;</code> 挂载并以 <code>currentColor</code> 自动适配暗底与纸底。
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="small" active={spriteBg === 'checker'} onClick={() => setSpriteBg('checker')}>
                棋盘透明底
              </Button>
              <Button variant="small" active={spriteBg === 'paper'} onClick={() => setSpriteBg('paper')}>
                绢灰底
              </Button>
              <Button variant="small" active={spriteBg === 'dark'} onClick={() => setSpriteBg('dark')}>
                暗墨底
              </Button>
            </div>
          </div>

          <div className="fs-sc-grid-2" style={{ marginBottom: 22 }}>
            <Panel material="dark" title="七级宋体排版规范" kicker="SONGTI FONT SCALE">
              <div className="fs-sc-type-row">
                <span style={{ fontSize: 'var(--fs-text-ending)', letterSpacing: '0.1em' }}>结局标题</span>
                <span className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.55 }}>40px / --fs-text-ending</span>
              </div>
              <div className="fs-sc-type-row">
                <span style={{ fontSize: 'var(--fs-text-page)', letterSpacing: '0.08em' }}>页面标题</span>
                <span className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.55 }}>26px / --fs-text-page</span>
              </div>
              <div className="fs-sc-type-row">
                <span style={{ fontSize: 'var(--fs-text-card)', letterSpacing: '0.08em' }}>卡片标题</span>
                <span className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.55 }}>22px / --fs-text-card</span>
              </div>
              <div className="fs-sc-type-row">
                <span style={{ fontSize: 'var(--fs-text-button)', letterSpacing: '0.08em' }}>面板按钮</span>
                <span className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.55 }}>18px / --fs-text-button</span>
              </div>
              <div className="fs-sc-type-row">
                <span style={{ fontSize: 'var(--fs-text-section)', letterSpacing: '0.08em' }}>区块标题</span>
                <span className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.55 }}>16px / --fs-text-section</span>
              </div>
              <div className="fs-sc-type-row">
                <span style={{ fontSize: 'var(--fs-text-body)' }}>正文内容，行距 1.6，克制古籍卷宗阅读节奏</span>
                <span className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.55 }}>14px / 1.6</span>
              </div>
              <div className="fs-sc-type-row">
                <span style={{ fontSize: 'var(--fs-text-caption)', opacity: 0.55 }}>辅助说明文字（55% 绢灰）</span>
                <span className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.55 }}>12px / caption</span>
              </div>
            </Panel>

            <Panel material="paper" variant="sheet" title="状态标签与回纹窗角" kicker="TAGS & ORNAMENTS">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
                <span className="fs-tag fs-tag--boxed">PLACE</span>
                <span className="fs-tag">AVAILABLE</span>
                <span className="fs-tag">USED</span>
                <span className="fs-tag fs-tag--warn">Event, Warning</span>
              </div>
              <div className="fs-divider-ornament" style={{ marginBottom: 18 }}>
                <Icon name="diamond" width={24} height={10} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: 16 }}>
                <div className="fs-sc-col">
                  <Icon name="corner-fret" size={44} />
                  <span className="fs-sc-cap" style={{ color: 'var(--fs-ink-muted)' }}>8×8 回纹角</span>
                </div>
                <div className="fs-sc-col">
                  <Icon name="corner-cloud" width={88} height={66} />
                  <span className="fs-sc-cap" style={{ color: 'var(--fs-ink-muted)' }}>云卷雕花角</span>
                </div>
                <div className="fs-sc-col">
                  <Icon name="archway" width={72} height={46} />
                  <span className="fs-sc-cap" style={{ color: 'var(--fs-ink-muted)' }}>牌楼徽记</span>
                </div>
              </div>
            </Panel>
          </div>

          <div
            className={`fs-sc-sprite-grid${
              spriteBg === 'checker' ? ' fs-checker-bg' : spriteBg === 'dark' ? ' is-dark' : ''
            }`}
            style={{
              backgroundColor:
                spriteBg === 'paper' ? 'var(--fs-silk)' : spriteBg === 'dark' ? '#161618' : undefined,
              color: spriteBg === 'dark' ? 'var(--fs-silk)' : 'var(--fs-ink-deep)',
            }}
          >
            {ALL_ICON_NAMES.map((name) => (
              <div
                key={name}
                className="fs-sc-sprite-cell"
                onClick={() => pushToast(`SVG Symbol: #fs-icon-${name}`)}
              >
                <Icon
                  name={name}
                  size={28}
                  color={name === 'exposure' ? 'var(--fs-vermilion)' : undefined}
                />
                <span className="fs-mono" style={{ fontSize: '0.68rem', opacity: 0.78 }}>
                  {name}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="fs-sc-footer">
        繁生千相 · 暗绢线刻设计系统 · React 19 + 原生 CSS Tokens + Canvas 2D + SVG Sprite + WAAPI · 100% file:// 离线可用
      </footer>

      <ToastStack items={toasts} onDismiss={dismissToast} />
    </>
  );
}
