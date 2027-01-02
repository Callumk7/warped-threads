import { describe, expect, it } from "vite-plus/test";

import { channelSchema } from "#/domain/channel";
import { pageSchema } from "#/domain/page";
import { projectSchema } from "#/domain/project";
import { taskSchema } from "#/domain/task";

import { resourceCandidates, searchResources } from "../search";
import type { ResourceSources } from "../search";

const workspaceId = "warped";

const channel = (id: string, name: string) => channelSchema.parse({ id, workspaceId, name });
const project = (id: string, name: string) => projectSchema.parse({ id, workspaceId, name });
const task = (id: string, projectId: string, title: string) =>
  taskSchema.parse({ id, projectId, title, status: "todo", assigneeId: null, references: [] });
const page = (id: string, projectId: string | null, parentPageId: string | null, title: string) =>
  pageSchema.parse({ id, workspaceId, projectId, parentPageId, title, references: [] });

const sources = (partial: Partial<ResourceSources>): ResourceSources => ({
  channels: [],
  projects: [],
  tasks: [],
  pages: [],
  ...partial,
});

const search = (partial: Partial<ResourceSources>, query: string) =>
  searchResources(resourceCandidates(sources(partial)), query);

const summary = (results: ReturnType<typeof search>) =>
  results.map(({ ref, label, context }) => `${ref.type}:${ref.id} ${label} (${context})`);

describe("resourceCandidates", () => {
  it("returns a typed reference, kind, trimmed label and context for each record", () => {
    const results = resourceCandidates(
      sources({
        pages: [page("spec", "auth", null, "  Auth spec ")],
        tasks: [task("t1", "auth", "Fix refresh")],
        projects: [project("auth", " Authentication ")],
        channels: [channel("dev", "development")],
      }),
    );

    expect(results).toEqual([
      { ref: { type: "channel", id: "dev" }, kind: "channel", label: "development", context: null },
      {
        ref: { type: "project", id: "auth" },
        kind: "project",
        label: "Authentication",
        context: null,
      },
      {
        ref: { type: "task", id: "t1" },
        kind: "task",
        label: "Fix refresh",
        context: "Authentication",
      },
      {
        ref: { type: "page", id: "spec" },
        kind: "page",
        label: "Auth spec",
        context: "Authentication",
      },
    ]);
  });

  it("gives duplicate titles different context where their location differs", () => {
    const results = resourceCandidates(
      sources({
        projects: [project("auth", "Authentication"), project("billing", "Billing")],
        tasks: [task("t-auth", "auth", "Fix login"), task("t-billing", "billing", "Fix login")],
        pages: [
          page("spec", "auth", null, "Spec"),
          page("research", "auth", null, "Research"),
          page("spec-notes", "auth", "spec", "Notes"),
          page("research-notes", "auth", "research", "Notes"),
          page("deep-notes", "auth", "spec-notes", "Notes"),
        ],
      }),
    );

    expect(summary(results.filter(({ label }) => label !== "Spec" && label !== "Research")))
      .toMatchInlineSnapshot(`
      [
        "project:auth Authentication (null)",
        "project:billing Billing (null)",
        "task:t-auth Fix login (Authentication)",
        "task:t-billing Fix login (Billing)",
        "page:spec-notes Notes (Authentication / Spec)",
        "page:research-notes Notes (Authentication / Research)",
        "page:deep-notes Notes (Authentication / Spec / Notes)",
      ]
    `);
  });

  it("keeps identical-looking results apart by reference", () => {
    const results = resourceCandidates(
      sources({ channels: [channel("general-1", "general"), channel("general-2", "general")] }),
    );

    expect(results.map(({ label, context }) => [label, context])).toEqual([
      ["general", null],
      ["general", null],
    ]);
    expect(results.map(({ ref }) => ref.id)).toEqual(["general-1", "general-2"]);
  });

  it("uses only the context that was supplied", () => {
    const results = resourceCandidates(
      sources({
        projects: [project("auth", "Authentication")],
        tasks: [task("orphan", "unloaded-project", "Orphaned task")],
        pages: [
          page("top", null, null, "Handbook"),
          page("child", null, "unloaded-page", "Onboarding"),
          page("partial", "auth", "unloaded-page", "Token refresh"),
          page("partial-project", "unloaded-project", "top", "Holidays"),
        ],
      }),
    );

    expect(summary(results.filter(({ kind }) => kind !== "project"))).toEqual([
      "task:orphan Orphaned task (null)",
      "page:top Handbook (null)",
      "page:child Onboarding (null)",
      "page:partial Token refresh (Authentication)",
      "page:partial-project Holidays (Handbook)",
    ]);
  });

  it("stops at a cycle in the page hierarchy", () => {
    const results = resourceCandidates(
      sources({ pages: [page("a", null, "b", "A"), page("b", null, "a", "B")] }),
    );

    expect(results.map(({ context }) => context)).toEqual(["B", "A"]);
  });
});

describe("searchResources", () => {
  const records = {
    channels: [channel("c-design", "design"), channel("c-dev", "development")],
    projects: [project("p-product", "Product design")],
    tasks: [
      task("t-review", "p-product", "Design review"),
      task("t-redesign", "p-product", "Redesigned nav"),
    ],
    pages: [page("pg-design", "p-product", null, "Design")],
  };

  it("ranks exact, then prefix, then substring matches, ignoring case and whitespace", () => {
    expect(summary(search(records, "  DESIGN "))).toEqual([
      "channel:c-design design (null)",
      "page:pg-design Design (Product design)",
      "task:t-review Design review (Product design)",
      "project:p-product Product design (null)",
      "task:t-redesign Redesigned nav (Product design)",
    ]);
  });

  it("treats repeated spaces as one", () => {
    expect(search(records, "design   review").map(({ ref }) => ref.id)).toEqual(["t-review"]);
    expect(
      search({ tasks: [task("t", "p", "Design   review")] }, "design review").map(
        ({ ref }) => ref.id,
      ),
    ).toEqual(["t"]);
  });

  it("matches names only, not context", () => {
    expect(search(records, "product").map(({ ref }) => ref.id)).toEqual(["p-product"]);
  });

  it("returns every candidate in order for a blank query", () => {
    const candidates = resourceCandidates(sources(records));

    expect(searchResources(candidates, "")).toEqual(candidates);
    expect(searchResources(candidates, "   ")).toEqual(candidates);
  });

  it("returns nothing when no label matches", () => {
    expect(search(records, "billing")).toEqual([]);
    expect(search({}, "design")).toEqual([]);
  });

  it("follows changes to the supplied records", () => {
    const before = sources(records);
    expect(search(before, "nav").map(({ label }) => label)).toEqual(["Redesigned nav"]);

    const after = sources({
      ...records,
      projects: [project("p-product", "Platform")],
      tasks: [task("t-redesign", "p-product", "Sidebar nav"), task("t-new", "p-product", "Nav")],
      pages: [],
    });

    expect(summary(search(after, "nav"))).toEqual([
      "task:t-new Nav (Platform)",
      "task:t-redesign Sidebar nav (Platform)",
    ]);
    expect(search(after, "design").map(({ ref }) => ref.id)).toEqual(["c-design"]);
  });
});
