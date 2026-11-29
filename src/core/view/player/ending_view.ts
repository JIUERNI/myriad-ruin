// Source: Myriad_Ruin/src/cards/view/player/ending_view.gd

import { EndingDefinition } from "../../content/ending_definition";

export interface EndingViewDictionary {
  id: string;
  outcome_name: string;
  category: string;
  title: string;
  epilogue: string;
  body: string;
}

export class EndingView {
  id = "";
  outcomeName = "";
  category = "";
  title = "";
  epilogue = "";
  body = "";

  static fromDefinition(definition: EndingDefinition | null): EndingView | null {
    if (definition === null) {
      return null;
    }
    const view = new EndingView();
    view.id = definition.id;
    view.outcomeName = definition.outcomeName;
    view.category = definition.category;
    view.title = definition.title;
    view.epilogue = definition.epilogue;
    view.body = definition.body;
    return view;
  }

  static fromData(data: Record<string, unknown>): EndingView | null {
    if (Object.keys(data).length === 0) {
      return null;
    }
    const view = new EndingView();
    view.id = String(data.id ?? "");
    view.outcomeName = String(data.outcome_name ?? "");
    view.category = String(data.category ?? "");
    view.title = String(data.title ?? "");
    view.epilogue = String(data.epilogue ?? "");
    view.body = String(data.body ?? "");
    return view;
  }

  toViewData(): EndingViewDictionary {
    return {
      id: this.id,
      outcome_name: this.outcomeName,
      category: this.category,
      title: this.title,
      epilogue: this.epilogue,
      body: this.body,
    };
  }
}
