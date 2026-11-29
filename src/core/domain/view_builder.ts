// Source: Myriad_Ruin/src/domain/view_builder.gd

import { DEFAULT_MANIFEST_PATH, createBundledContentSource } from "../app/bundled_content";
import type { CardSystem } from "../card_system";
import type { ContentDB } from "../content/content_db";
import { ContentLoader } from "../content/content_loader";
import { RuleConfig } from "../content/rule_config";
import { EventLogView } from "../view/player/event_log_view";
import { FactionView } from "../view/player/faction_view";
import { HandView } from "../view/player/hand_view";
import { LineageCatalogView } from "../view/player/lineage_catalog_view";
import { LocationView } from "../view/player/location_view";
import { MapView } from "../view/player/map_view";
import { MonthView } from "../view/player/month_view";
import { PlayerView } from "../view/player/player_view";
import { RulesView } from "../view/player/rules_view";
import { ViewRequest } from "../view/player/view_request";
import { PlayerViewProvider } from "./player_view_provider";

export class ViewBuilder {
  private _provider: PlayerViewProvider;
  private _cardSystem: CardSystem | null;
  private _staticContent: ContentDB | null = null;
  private _staticLoadAttempted = false;

  constructor(cardSystem: CardSystem | null = null) {
    this._cardSystem = cardSystem;
    this._provider = new PlayerViewProvider(cardSystem);
  }

  rebind(cardSystem: CardSystem | null): void {
    this._cardSystem = cardSystem;
    this._provider.setCardSystem(cardSystem);
  }

  private _catalogContent(): ContentDB | null {
    if (!this._staticLoadAttempted) {
      this._staticLoadAttempted = true;
      const loader = new ContentLoader(createBundledContentSource());
      const result = loader.loadFromManifest(DEFAULT_MANIFEST_PATH);
      if (result.ok) {
        this._staticContent = result.db;
      }
    }
    return this._staticContent;
  }

  build(request: ViewRequest | null): PlayerView {
    if (request === null) {
      return new PlayerView("");
    }
    switch (request.kind) {
      case ViewRequest.MAP:
        return MapView.fromData(this._provider.mapView());
      case ViewRequest.LOCATION:
        return LocationView.fromData(this._provider.locationView(request.locationId));
      case ViewRequest.FACTION:
        return FactionView.fromData(this._provider.factionView(request.factionId));
      case ViewRequest.MONTH:
        return MonthView.fromData(this._provider.monthView());
      case ViewRequest.HAND:
        return HandView.fromData(this._provider.handView());
      case ViewRequest.EVENT_LOG:
        return EventLogView.fromData(this._provider.eventLogView(request.month));
      case ViewRequest.RULES:
        return RulesView.fromRule(
          this._cardSystem !== null ? this._cardSystem.getRuleConfig() : new RuleConfig(),
        );
      case ViewRequest.LINEAGES: {
        const catalog = this._catalogContent();
        return LineageCatalogView.fromDefinitions(catalog !== null ? catalog.getLineages() : []);
      }
      default:
        return new PlayerView(request.kind);
    }
  }
}
