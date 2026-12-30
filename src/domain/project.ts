import { z } from "zod";
import { projectIdSchema, workspaceIdSchema } from "./ids";
import { nonBlankTextSchema } from "./text";

export const projectSchema = z.object({
  id: projectIdSchema,
  workspaceId: workspaceIdSchema,
  name: nonBlankTextSchema,
});

export type Project = z.infer<typeof projectSchema>;
