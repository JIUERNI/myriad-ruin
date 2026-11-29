// Source: Myriad_Ruin/src/cards/content/ending_definition.gd

export class EndingDefinition {
  id = "";
  outcomeName = "";
  category = "";
  title = "";
  epilogue = "";
  body = "";
  sourceFile = "";

  copyDefinition(): EndingDefinition {
    const copy = new EndingDefinition();
    copy.id = this.id;
    copy.outcomeName = this.outcomeName;
    copy.category = this.category;
    copy.title = this.title;
    copy.epilogue = this.epilogue;
    copy.body = this.body;
    copy.sourceFile = this.sourceFile;
    return copy;
  }
}
