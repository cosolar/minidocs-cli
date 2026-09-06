import { describe, expect, it } from "vitest";

import { CliError } from "../../../utils/errors.js";
import {
  buildDocPayload,
  normalizeDocPhase,
  renderMarkdownHtml,
  type KnowledgeBaseDoc,
} from "../types.js";

function createExistingDoc(overrides: Partial<KnowledgeBaseDoc> = {}): KnowledgeBaseDoc {
  return {
    apiVersion: "minidocs.halo.run/v1alpha1",
    kind: "KnowledgeBaseDoc",
    metadata: { name: "doc-abc" },
    spec: {
      knowledgeBaseName: "kb-1",
      title: "Original",
      raw: "# Original",
      content: "<h1>Original</h1>",
      phase: "draft",
      priority: 2,
      tags: ["a"],
    },
    ...overrides,
  };
}

describe("renderMarkdownHtml", () => {
  it("renders markdown headings to HTML", () => {
    expect(renderMarkdownHtml("# Hello")).toContain("<h1>Hello</h1>");
  });

  it("renders inline code", () => {
    expect(renderMarkdownHtml("Use `code` here")).toContain("<code>code</code>");
  });

  it("keeps raw HTML when html is enabled", () => {
    expect(renderMarkdownHtml("<div>raw</div>")).toContain("<div>raw</div>");
  });
});

describe("normalizeDocPhase", () => {
  it("returns undefined for empty input", () => {
    expect(normalizeDocPhase(undefined)).toBeUndefined();
    expect(normalizeDocPhase("  ")).toBeUndefined();
  });

  it("normalizes valid phases case-insensitively", () => {
    expect(normalizeDocPhase("Published")).toBe("published");
    expect(normalizeDocPhase("draft")).toBe("draft");
  });

  it("throws on invalid phase", () => {
    expect(() => normalizeDocPhase("archived")).toThrow(CliError);
  });
});

describe("buildDocPayload create", () => {
  it("throws when title is missing", () => {
    expect(() => buildDocPayload("kb-1", {}, "create")).toThrow(CliError);
  });

  it("builds a minimal draft payload", () => {
    const payload = buildDocPayload("kb-1", { title: "Hello" }, "create");

    expect(payload.apiVersion).toBe("minidocs.halo.run/v1alpha1");
    expect(payload.kind).toBe("KnowledgeBaseDoc");
    expect(payload.metadata.generateName).toBe("doc-");
    expect(payload.spec.knowledgeBaseName).toBe("kb-1");
    expect(payload.spec.title).toBe("Hello");
    expect(payload.spec.phase).toBe("draft");
    expect(payload.spec.raw).toBeUndefined();
  });

  it("renders raw markdown into content", () => {
    const payload = buildDocPayload(
      "kb-1",
      { title: "Hello", raw: "# Hello" },
      "create",
    );

    expect(payload.spec.raw).toBe("# Hello");
    expect(payload.spec.content).toContain("<h1>Hello</h1>");
  });

  it("parses tags and priority", () => {
    const payload = buildDocPayload(
      "kb-1",
      { title: "Hello", tags: "a, b,", priority: "3", phase: "published" },
      "create",
    );

    expect(payload.spec.tags).toEqual(["a", "b"]);
    expect(payload.spec.priority).toBe(3);
    expect(payload.spec.phase).toBe("published");
  });
});

describe("buildDocPayload update", () => {
  it("throws when existing doc is missing", () => {
    expect(() => buildDocPayload("kb-1", {}, "update")).toThrow(CliError);
  });

  it("preserves fields when nothing is changed", () => {
    const existing = createExistingDoc();
    const payload = buildDocPayload("kb-1", {}, "update", existing);

    expect(payload.spec.title).toBe("Original");
    expect(payload.spec.raw).toBe("# Original");
    expect(payload.spec.content).toBe("<h1>Original</h1>");
    expect(payload.spec.phase).toBe("draft");
    expect(payload.spec.priority).toBe(2);
    expect(payload.spec.tags).toEqual(["a"]);
  });

  it("applies updated fields and re-renders content", () => {
    const existing = createExistingDoc();
    const payload = buildDocPayload(
      "kb-1",
      { title: "Updated", raw: "## New", phase: "published" },
      "update",
      existing,
    );

    expect(payload.spec.title).toBe("Updated");
    expect(payload.spec.raw).toBe("## New");
    expect(payload.spec.content).toContain("<h2>New</h2>");
    expect(payload.spec.phase).toBe("published");
    expect(payload.spec.priority).toBe(2);
  });

  it("clears slug when --slug is empty", () => {
    const existing = createExistingDoc({ spec: { title: "Original", slug: "old" } });
    const payload = buildDocPayload("kb-1", { slug: "" }, "update", existing);

    expect(payload.spec.slug).toBeUndefined();
  });
});
