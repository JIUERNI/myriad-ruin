export { adaptCard } from './shared';
export { adaptMainMenu, type AdaptMainMenuInput } from './main_menu_adapter';
export { adaptLineageSelect, type AdaptLineageSelectInput } from './lineage_select_adapter';
export { adaptMapView, type AdaptMapViewInput } from './map_adapter';
export { adaptLocationDetail, type AdaptLocationDetailInput } from './location_adapter';
export { adaptFactionDetail, type AdaptFactionDetailInput } from './faction_adapter';
export { adaptPersonDetail, type AdaptPersonDetailInput } from './person_adapter';
export { adaptDarkInsert, type AdaptDarkInsertInput } from './dark_insert_adapter';
export { adaptConfirmPanel, type ConfirmDraft } from './confirm_panel_adapter';
export { adaptMonthEvent, type AdaptMonthEventInput } from './month_event_adapter';
export { adaptMonthReport, type AdaptMonthReportInput } from './month_report_adapter';
export { adaptPauseMenu, type AdaptPauseMenuInput } from './pause_menu_adapter';
export {
  adaptTutorialOverlay,
  type AdaptTutorialOverlayInput,
} from './tutorial_overlay_adapter';
export {
  clearStoredSave,
  exportSessionSaveJson,
  getAppLocaleShort,
  hasStoredSave,
  importSessionSaveJson,
  initAppLocaleSetting,
  restoreSessionFromStorage,
  saveSessionToStorage,
  setAppLocale,
  toggleAppLocale,
  type SaveLoadBridgeResult,
} from './platform_bridge';
