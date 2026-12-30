import { z } from "zod";
import {
  blockIdSchema,
  channelIdSchema,
  messageIdSchema,
  pageIdSchema,
  projectIdSchema,
  taskIdSchema,
  threadIdSchema,
} from "./ids";

// Strict, so an ambiguous value such as `{ type: "channel", id, threadId }` fails instead of
// silently losing a key.
export const channelRefSchema = z.strictObject({ type: z.literal("channel"), id: channelIdSchema });
export const threadRefSchema = z.strictObject({ type: z.literal("thread"), id: threadIdSchema });
export const messageRefSchema = z.strictObject({ type: z.literal("message"), id: messageIdSchema });
export const projectRefSchema = z.strictObject({ type: z.literal("project"), id: projectIdSchema });
export const taskRefSchema = z.strictObject({ type: z.literal("task"), id: taskIdSchema });
export const pageRefSchema = z.strictObject({ type: z.literal("page"), id: pageIdSchema });
// Omits the page: the reference must survive the block moving to another one.
export const blockRefSchema = z.strictObject({ type: z.literal("block"), id: blockIdSchema });

/**
 * The address of any linkable resource. A `references` list of these is a set of cross-links: it
 * does not contain, assign or grant access to its targets. Backlinks are derived, not stored.
 */
export const resourceRefSchema = z.discriminatedUnion("type", [
  channelRefSchema,
  threadRefSchema,
  messageRefSchema,
  projectRefSchema,
  taskRefSchema,
  pageRefSchema,
  blockRefSchema,
]);

export type ResourceRef = z.infer<typeof resourceRefSchema>;
