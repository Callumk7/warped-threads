import type { Channel } from "#/domain/channel";
import type { PageId, ProjectId } from "#/domain/ids";
import type { Page } from "#/domain/page";
import type { Project } from "#/domain/project";
import type { ResourceRef } from "#/domain/resource-ref";
import type { Task } from "#/domain/task";

/**
 * Finds channels, projects, tasks and pages among records the caller has already loaded. It keeps
 * no copy of them: pass the current records each time, for example the results of
 * `channelsQuery`, `projectsQuery`, `tasksQuery` and `pagesQuery`, and the results follow.
 *
 * It searches only what it is given. An empty list means no supplied record matched, not that no
 * such resource exists.
 */

export type ResourceKind = "channel" | "project" | "task" | "page";

export type ResourceSearchRef = Extract<ResourceRef, { type: ResourceKind }>;

export type ResourceSources = {
  channels: readonly Pick<Channel, "id" | "name">[];
  projects: readonly Pick<Project, "id" | "name">[];
  tasks: readonly Pick<Task, "id" | "projectId" | "title">[];
  pages: readonly Pick<Page, "id" | "projectId" | "parentPageId" | "title">[];
};

/**
 * One resource the picker can show and select.
 *
 * - `ref` addresses the record and is unique among results, so use it as the list key and the
 *   selection. Two results can have the same `kind`, `label` and `context`; `ref` still tells them
 *   apart.
 * - `kind` is `ref.type`, repeated for display.
 * - `label` is the channel or project name, or the task or page title, without surrounding
 *   whitespace.
 * - `context` says where the resource lives, from supplied records only. For a task it is its
 *   project's name. For a page it is its project's name followed by its parent pages' titles,
 *   outermost first, joined by " / ". It is `null` for channels and projects, and when none of
 *   those records were supplied. It is never searched.
 */
export type ResourceResult = {
  ref: ResourceSearchRef;
  kind: ResourceKind;
  label: string;
  context: string | null;
};

/**
 * Lists every supplied resource: channels, then projects, tasks and pages, each in the order
 * given. Supply records in the order people see them, such as sidebar position.
 */
export function resourceCandidates(sources: ResourceSources): ResourceResult[] {
  const projectNames = new Map<ProjectId, string>(
    sources.projects.map((project) => [project.id, project.name.trim()]),
  );
  const pagesById = new Map<PageId, ResourceSources["pages"][number]>(
    sources.pages.map((page) => [page.id, page]),
  );

  const pageContext = (page: ResourceSources["pages"][number]) => {
    const ancestors: string[] = [];
    const seen = new Set<PageId>([page.id]);
    let parent = page.parentPageId === null ? undefined : pagesById.get(page.parentPageId);
    // Stops at a parent that was not supplied, and at a cycle, which the domain does not rule out.
    while (parent && !seen.has(parent.id)) {
      seen.add(parent.id);
      ancestors.unshift(parent.title.trim());
      parent = parent.parentPageId === null ? undefined : pagesById.get(parent.parentPageId);
    }
    const project = page.projectId === null ? undefined : projectNames.get(page.projectId);
    const parts = project === undefined ? ancestors : [project, ...ancestors];
    return parts.length === 0 ? null : parts.join(" / ");
  };

  return [
    ...sources.channels.map((channel): ResourceResult => ({
      ref: { type: "channel", id: channel.id },
      kind: "channel",
      label: channel.name.trim(),
      context: null,
    })),
    ...sources.projects.map((project): ResourceResult => ({
      ref: { type: "project", id: project.id },
      kind: "project",
      label: project.name.trim(),
      context: null,
    })),
    ...sources.tasks.map((task): ResourceResult => ({
      ref: { type: "task", id: task.id },
      kind: "task",
      label: task.title.trim(),
      context: projectNames.get(task.projectId) ?? null,
    })),
    ...sources.pages.map((page): ResourceResult => ({
      ref: { type: "page", id: page.id },
      kind: "page",
      label: page.title.trim(),
      context: pageContext(page),
    })),
  ];
}

/**
 * Returns the candidates whose label contains the query, ignoring case, surrounding whitespace and
 * repeated spaces. Exact matches come first, then labels that start with the query, then the rest.
 * Ties keep the candidates' order. A blank query returns every candidate in order.
 */
export function searchResources(
  candidates: readonly ResourceResult[],
  query: string,
): ResourceResult[] {
  const needle = normalize(query);
  if (needle === "") return [...candidates];

  const ranked: { result: ResourceResult; rank: number }[] = [];
  for (const result of candidates) {
    const label = normalize(result.label);
    if (label === needle) ranked.push({ result, rank: 0 });
    else if (label.startsWith(needle)) ranked.push({ result, rank: 1 });
    else if (label.includes(needle)) ranked.push({ result, rank: 2 });
  }
  // Array.prototype.sort is stable, so equal ranks keep the candidates' order.
  return ranked.sort((a, b) => a.rank - b.rank).map(({ result }) => result);
}

function normalize(text: string) {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}
