import { z } from "zod";
import { blockIdSchema, pageIdSchema, projectIdSchema, workspaceIdSchema } from "./ids";
import { resourceRefSchema } from "./resource-ref";
import { nonBlankTextSchema } from "./text";

export const pageSchema = z.object({
  id: pageIdSchema,
  workspaceId: workspaceIdSchema,
  /** `null` means the page lives at workspace level. */
  projectId: projectIdSchema.nullable(),
  /** `null` means the page is at the top of its hierarchy. */
  parentPageId: pageIdSchema.nullable(),
  title: nonBlankTextSchema,
  references: z.array(resourceRefSchema),
});

/**
 * Where an addressable block currently lives. `pageId` changes if the block moves; `id` does not.
 * Content and order belong to the editor, and blocks need not be stored as separate records.
 */
export const blockSchema = z.object({
  id: blockIdSchema,
  pageId: pageIdSchema,
});

export type Page = z.infer<typeof pageSchema>;
export type Block = z.infer<typeof blockSchema>;
