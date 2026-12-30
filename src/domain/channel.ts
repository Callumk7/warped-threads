import { z } from "zod";
import { channelIdSchema, workspaceIdSchema } from "./ids";
import { nonBlankTextSchema } from "./text";

export const channelSchema = z.object({
  id: channelIdSchema,
  workspaceId: workspaceIdSchema,
  name: nonBlankTextSchema,
});

export type Channel = z.infer<typeof channelSchema>;
