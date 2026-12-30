import { z } from "zod";
import { actorIdSchema, messageIdSchema } from "./ids";
import { channelRefSchema, resourceRefSchema, threadRefSchema } from "./resource-ref";
import { nonBlankTextSchema } from "./text";

/** The one channel or thread a message belongs to. */
export const messageContainerSchema = z.discriminatedUnion("type", [
  channelRefSchema,
  threadRefSchema,
]);

export const messageSchema = z.object({
  id: messageIdSchema,
  container: messageContainerSchema,
  authorId: actorIdSchema,
  /** Plain text until an editor format is chosen. */
  text: nonBlankTextSchema,
  /** ISO 8601 in UTC. Not unique, so order by `id` as well when timestamps match. */
  createdAt: z.iso.datetime(),
  references: z.array(resourceRefSchema),
});

export type MessageContainer = z.infer<typeof messageContainerSchema>;
export type Message = z.infer<typeof messageSchema>;
