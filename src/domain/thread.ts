import { z } from "zod";
import { threadIdSchema, workspaceIdSchema } from "./ids";
import {
  blockRefSchema,
  messageRefSchema,
  pageRefSchema,
  resourceRefSchema,
  taskRefSchema,
} from "./resource-ref";
import { nonBlankTextSchema } from "./text";

/**
 * What a thread comments on. Channels are excluded because they hold messages directly, and
 * threads because reply trees stay one level deep.
 */
export const threadAnchorSchema = z.discriminatedUnion("type", [
  messageRefSchema,
  taskRefSchema,
  pageRefSchema,
  blockRefSchema,
]);

export const threadSchema = z.object({
  id: threadIdSchema,
  workspaceId: workspaceIdSchema,
  title: nonBlankTextSchema.nullable(),
  /** `null` means standalone. Anchors are not unique: several threads can share one. */
  anchor: threadAnchorSchema.nullable(),
  references: z.array(resourceRefSchema),
});

export type ThreadAnchor = z.infer<typeof threadAnchorSchema>;
export type Thread = z.infer<typeof threadSchema>;
