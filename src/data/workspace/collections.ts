import { collectionOptions, localOnlyCollectionOptions } from "@tanstack/react-db";

import type { Actor } from "#/domain/actor";
import type { Channel } from "#/domain/channel";
import type { Message } from "#/domain/message";
import type { Page } from "#/domain/page";
import type { Project } from "#/domain/project";
import type { Task } from "#/domain/task";
import type { Thread } from "#/domain/thread";

// Each workspace store opens its own collections from these descriptors. Only `./store` writes to
// them; everything else reads through `./queries`.

/** Live queries sort by ID by default, so records shown in lists carry their place in them. */
export type Positioned<T> = T & { position: number };

const local = <T extends { id: string }>(id: string) =>
  collectionOptions(id, () =>
    localOnlyCollectionOptions<T, T["id"]>({ id, getKey: (record) => record.id }),
  );

export const actorsCollection = local<Actor>("actors");
export const channelsCollection = local<Positioned<Channel>>("channels");
export const projectsCollection = local<Positioned<Project>>("projects");
export const tasksCollection = local<Positioned<Task>>("tasks");
export const pagesCollection = local<Positioned<Page>>("pages");
export const threadsCollection = local<Thread>("threads");
export const messagesCollection = local<Message>("messages");
