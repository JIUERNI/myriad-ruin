// Source: Myriad_Ruin/src/cards/content/content_document.gd

export class ContentDocument {
  kind = "";
  entries: Record<string, unknown>[] = [];
  sourceFile = "";

  static create(
    kind: string,
    entries: Record<string, unknown>[],
    sourceFile: string,
  ): ContentDocument {
    const doc = new ContentDocument();
    doc.kind = kind;
    doc.entries = entries;
    doc.sourceFile = sourceFile;
    return doc;
  }

  entryPath(index: number): string {
    if (this.kind === "rules") {
      return "rules";
    }
    return `${this.kind}[${index}]`;
  }
}
