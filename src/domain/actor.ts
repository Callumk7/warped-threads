import { z } from "zod";
import { actorIdSchema } from "./ids";
import { nonBlankTextSchema } from "./text";

/**
 * Who contributed. How an agent connects, and its sessions and runs, are separate concerns that
 * an identity can outlive.
 */
export const actorSchema = z.object({
  id: actorIdSchema,
  kind: z.enum(["human", "agent"]),
  name: nonBlankTextSchema,
});

export type Actor = z.infer<typeof actorSchema>;
