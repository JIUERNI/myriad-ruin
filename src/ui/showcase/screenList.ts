export type PreviewScreenId =
  | 'GameMap'
  | 'LocationDetail'
  | 'FactionDetail'
  | 'DarkInsert'
  | 'MonthEvent'
  | 'MonthReport'
  | 'Ending'
  | 'LineageSelect'
  | 'ConfirmPanel'
  | 'MainMenu'
  | 'PauseMenu'
  | 'TutorialOverlay';

export const PREVIEW_SCREENS: Array<{ id: PreviewScreenId; label: string }> = [
  { id: 'GameMap', label: '主局面 · 舆图' },
  { id: 'FactionDetail', label: '势力详情 · 二级菜单' },
  { id: 'LocationDetail', label: '地点落子' },
  { id: 'DarkInsert', label: '暗牌植入' },
  { id: 'MonthEvent', label: '月末事件 · 检定' },
  { id: 'MonthReport', label: '卷宗月报' },
  { id: 'Ending', label: '终局结局' },
  { id: 'LineageSelect', label: '开局 · 家世' },
  { id: 'ConfirmPanel', label: '确认弹窗' },
  { id: 'MainMenu', label: '主标题' },
  { id: 'PauseMenu', label: '暂停设置' },
  { id: 'TutorialOverlay', label: '新手教程遮罩' },
];
