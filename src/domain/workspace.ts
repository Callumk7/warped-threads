import { z } from "zod";
import { workspaceIdSchema } from "./ids";
import { nonBlankTextSchema } from "./text";

export const workspaceSchema = z.object({
  id: workspaceIdSchema,
  name: nonBlankTextSchema,
});

export type Workspace = z.infer<typeof workspaceSchema>;
