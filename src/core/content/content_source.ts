// Source: Myriad_Ruin/src/cards/content/content_source.gd & content_source_result.gd

import { ContentIssue } from "./content_issue";

export class ContentSourceResult {
  ok = false;
  data: unknown = null;
  issue: ContentIssue | null = null;

  static success(data: unknown): ContentSourceResult {
    const result = new ContentSourceResult();
    result.ok = true;
    result.data = data;
    return result;
  }

  static failure(issue: ContentIssue): ContentSourceResult {
    const result = new ContentSourceResult();
    result.ok = false;
    result.issue = issue;
    return result;
  }
}

export abstract class ContentSource {
  getSourceFormat(): string {
    return "";
  }

  readManifest(_path: string): ContentSourceResult | null {
    return null;
  }

  readDocument(_path: string): ContentSourceResult | null {
    return null;
  }

  resolvePath(_manifestPath: string, relativePath: string): string {
    return relativePath;
  }
}
