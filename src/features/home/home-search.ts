export type HomeSearch = { channel?: string; task?: string; page?: string };

const text = (value: unknown) => (typeof value === "string" ? value : undefined);

/**
 * Checks shape only. Looking up IDs here would pull the sample data into the main bundle; the view
 * treats an unknown ID as nothing selected.
 */
export function validateHomeSearch(search: Record<string, unknown>): HomeSearch {
  // The router merges this with the raw search, so clear invalid fields explicitly. One panel
  // can't show two resources, so a link to both opens neither.
  const ambiguous = search.task !== undefined && search.page !== undefined;
  return {
    channel: text(search.channel),
    task: ambiguous ? undefined : text(search.task),
    page: ambiguous ? undefined : text(search.page),
  };
}
