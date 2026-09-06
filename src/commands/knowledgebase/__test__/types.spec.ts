import { describe, expect, it } from "vitest";

import { CliError } from "../../../utils/errors.js";
import {
  buildKnowledgeBasePayload,
  normalizeSortBy,
  type KnowledgeBase,
} from "../types.js";

function createExistingKb(overrides: Partial<KnowledgeBase> = {}): KnowledgeBase {
  return {
    apiVersion: "minidocs.halo.run/v1alpha1",
    kind: "KnowledgeBase",
    metadata: { name: "kb-1" },
    spec: {
      displayName: "Original",
      slug: "original",
      priority: 5,
      tags: ["a"],
      members: ["alice"],
    },
    ...overrides,
  };
}

describe("buildKnowledgeBasePayload create", () => {
  it("throws when display name is missing", () => {
    expect(() => buildKnowledgeBasePayload({}, "create")).toThrow(CliError);
  });

  it("builds a minimal payload", () => {
    const payload = buildKnowledgeBasePayload({ displayName: "Docs" }, "create");

    expect(payload.apiVersion).toBe("minidocs.halo.run/v1alpha1");
    expect(payload.kind).toBe("KnowledgeBase");
    expect(payload.metadata.generateName).toBe("knowledgebase-");
    expect(payload.spec.displayName).toBe("Docs");
    expect(payload.spec.publicVisible).toBeUndefined();
  });

  it("parses csv and boolean options", () => {
    const payload = buildKnowledgeBasePayload(
      {
        displayName: "Docs",
        members: "alice, bob",
        tags: "x,y",
        public: "true",
        priority: "2",
        shareEnabled: "false",
      },
      "create",
    );

    expect(payload.spec.members).toEqual(["alice", "bob"]);
    expect(payload.spec.tags).toEqual(["x", "y"]);
    expect(payload.spec.publicVisible).toBe(true);
    expect(payload.spec.priority).toBe(2);
    expect(payload.spec.shareEnabled).toBe(false);
  });

  it("throws on invalid boolean", () => {
    expect(() =>
      buildKnowledgeBasePayload({ displayName: "Docs", public: "maybe" }, "create"),
    ).toThrow(CliError);
  });
});

describe("buildKnowledgeBasePayload update", () => {
  it("throws when existing kb is missing", () => {
    expect(() => buildKnowledgeBasePayload({}, "update")).toThrow(CliError);
  });

  it("preserves fields when nothing is changed", () => {
    const existing = createExistingKb();
    const payload = buildKnowledgeBasePayload({}, "update", existing);

    expect(payload.spec.displayName).toBe("Original");
    expect(payload.spec.slug).toBe("original");
    expect(payload.spec.priority).toBe(5);
    expect(payload.spec.tags).toEqual(["a"]);
    expect(payload.spec.members).toEqual(["alice"]);
  });

  it("applies updated fields", () => {
    const existing = createExistingKb();
    const payload = buildKnowledgeBasePayload(
      { displayName: "New", members: "bob" },
      "update",
      existing,
    );

    expect(payload.spec.displayName).toBe("New");
    expect(payload.spec.members).toEqual(["bob"]);
    expect(payload.spec.tags).toEqual(["a"]);
  });

  it("clears slug when --slug is empty", () => {
    const existing = createExistingKb();
    const payload = buildKnowledgeBasePayload({ slug: "" }, "update", existing);

    expect(payload.spec.slug).toBeUndefined();
  });
});

describe("normalizeSortBy", () => {
  it("defaults to updateTime", () => {
    expect(normalizeSortBy(undefined)).toBe("updateTime");
    expect(normalizeSortBy("")).toBe("updateTime");
  });

  it("normalizes valid sort fields", () => {
    expect(normalizeSortBy("DOCCOUNT")).toBe("docCount");
    expect(normalizeSortBy("createTime")).toBe("createTime");
  });

  it("throws on unsupported sort field", () => {
    expect(() => normalizeSortBy("views")).toThrow(CliError);
  });
});
