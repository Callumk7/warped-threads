import { z } from "zod";
import { actorIdSchema, projectIdSchema, taskIdSchema } from "./ids";
import { resourceRefSchema } from "./resource-ref";
import { nonBlankTextSchema } from "./text";

export const taskStatusSchema = z.enum(["todo", "in_progress", "done"]);

export const taskSchema = z.object({
  id: taskIdSchema,
  projectId: projectIdSchema,
  title: nonBlankTextSchema,
  status: taskStatusSchema,
  assigneeId: actorIdSchema.nullable(),
  /** Includes the message a task was created from, if any. */
  references: z.array(resourceRefSchema),
});

export type TaskStatus = z.infer<typeof taskStatusSchema>;
export type Task = z.infer<typeof taskSchema>;
