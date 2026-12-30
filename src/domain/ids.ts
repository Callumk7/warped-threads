import { z } from "zod";

// IDs are opaque: nothing should parse meaning out of them. Whitespace is rejected because they
// appear in URLs. Branding stops one resource's ID being passed where another's is expected.
const idSchema = z.string().regex(/^\S+$/, "Expected a non-empty ID without whitespace");

export const workspaceIdSchema = idSchema.brand<"WorkspaceId">();
export const actorIdSchema = idSchema.brand<"ActorId">();
export const channelIdSchema = idSchema.brand<"ChannelId">();
export const threadIdSchema = idSchema.brand<"ThreadId">();
export const messageIdSchema = idSchema.brand<"MessageId">();
export const projectIdSchema = idSchema.brand<"ProjectId">();
export const taskIdSchema = idSchema.brand<"TaskId">();
export const pageIdSchema = idSchema.brand<"PageId">();
export const blockIdSchema = idSchema.brand<"BlockId">();

export type WorkspaceId = z.infer<typeof workspaceIdSchema>;
export type ActorId = z.infer<typeof actorIdSchema>;
export type ChannelId = z.infer<typeof channelIdSchema>;
export type ThreadId = z.infer<typeof threadIdSchema>;
export type MessageId = z.infer<typeof messageIdSchema>;
export type ProjectId = z.infer<typeof projectIdSchema>;
export type TaskId = z.infer<typeof taskIdSchema>;
export type PageId = z.infer<typeof pageIdSchema>;
export type BlockId = z.infer<typeof blockIdSchema>;
