import { DbProvider, useLiveQuery } from "@tanstack/react-db";
import { Link, linkOptions, useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

import { NavLink } from "#/components/nav-row";
import { ResourceLink } from "#/components/resource-link";
import { SplitView } from "#/components/split-view";
import { taskStatusLabels } from "#/components/task-link";
import { WorkspaceFrame } from "#/components/workspace-frame";
import {
  actorsQuery,
  channelsQuery,
  messageQuery,
  messagesQuery,
  pagesQuery,
  projectQuery,
  projectsQuery,
  replyCountsQuery,
  tasksQuery,
  threadsQuery,
} from "#/data/workspace/queries";
import type { WorkspaceStore } from "#/data/workspace/store";
import type { Actor } from "#/domain/actor";
import type { Channel } from "#/domain/channel";
import type { Message } from "#/domain/message";
import type { Thread } from "#/domain/thread";
import type { Page } from "#/domain/page";
import type { ResourceRef } from "#/domain/resource-ref";
import type { Task } from "#/domain/task";
import { ChannelView } from "#/features/channels/channel-view";
import { ThreadView } from "#/features/channels/thread-view";
import { PageDetail } from "#/features/pages/page-detail";
import { ProjectBoard } from "#/features/projects/project-board";
import { AddTaskControl } from "#/features/tasks/add-task-control";
import { MessageTaskControl } from "#/features/tasks/message-task-control";
import { TaskDetail } from "#/features/tasks/task-detail";

import type { HomeSearch } from "./home-search";
import { workspaceStoreFor } from "./workspace-store";

type Detail = { type: "task"; record: Task } | { type: "page"; record: Page };

export function Home({ search }: { search: HomeSearch }) {
  const store = workspaceStoreFor(useRouter());
  return (
    <DbProvider client={store.client}>
      <HomeWorkspace store={store} search={search} />
    </DbProvider>
  );
}

function HomeWorkspace({ store, search }: { store: WorkspaceStore; search: HomeSearch }) {
  const { data: actors } = useLiveQuery({ query: actorsQuery });
  const { data: channels } = useLiveQuery({ query: channelsQuery });
  const { data: projects } = useLiveQuery({ query: projectsQuery });
  const { data: tasks } = useLiveQuery({ query: tasksQuery });
  const { data: pages } = useLiveQuery({ query: pagesQuery });

  const channel = channels.find(({ id }) => id === search.channel) ?? channels[0];
  const project = projects.find(({ id }) => id === search.project);
  const primarySearch = project ? { project: project.id } : { channel: channel.id };
  const container = { type: "channel", id: channel.id } as const;
  const { data: messages } = useLiveQuery({
    query: (q) => (project ? undefined : messagesQuery(container)(q)),
  });
  const { data: threads } = useLiveQuery({ query: threadsQuery });
  const { data: counts } = useLiveQuery({ query: replyCountsQuery });
  const replyCounts = new Map(counts.map(({ threadId, total }) => [threadId, total]));
  // The domain allows multiple discussions per anchor. Channel replies use the first one.
  const discussions = new Map<Message["id"], Thread>();
  for (const thread of threads) {
    const { anchor } = thread;
    if (anchor?.type === "message" && !discussions.has(anchor.id))
      discussions.set(anchor.id, thread);
  }
  // Backlinks are derived: a task created from a message references it, not the other way round.
  const linkedTasks = new Map<Message["id"], ResourceRef[]>();
  for (const { id, references } of tasks) {
    for (const reference of references) {
      if (reference.type !== "message") continue;
      const links = linkedTasks.get(reference.id) ?? [];
      linkedTasks.set(reference.id, [...links, { type: "task", id }]);
    }
  }
  const original = messages?.find(({ id }) => id === search.replyTo);
  const discussion = original && discussions.get(original.id);
  const detail = findDetail(search);

  function findDetail({ task: taskId, page: pageId }: HomeSearch): Detail | undefined {
    const task = tasks.find(({ id }) => id === taskId);
    if (task) return { type: "task", record: task };
    const page = pages.find(({ id }) => id === pageId);
    return page && { type: "page", record: page };
  }

  // Kept outside the composer, which remounts for each channel. Not rendered, so not state.
  const drafts = useRef(new Map<Channel["id"], string>());
  const replyDrafts = useRef(new Map<Message["id"], string>());
  const heading = useRef<HTMLHeadingElement>(null);
  const lastFocused = useRef<HTMLElement>(null);

  // Closing a panel removes the focused element. Go back to what opened it, or to the primary
  // heading if that is gone, hidden or was never focused.
  const detailId = detail?.record.id ?? original?.id;
  const previousDetailId = useRef(detailId);
  useEffect(() => {
    const closed = previousDetailId.current && !detailId;
    previousDetailId.current = detailId;
    if (!closed || (document.activeElement && document.activeElement !== document.body)) return;
    lastFocused.current?.focus({ preventScroll: true });
    if (document.activeElement !== lastFocused.current) heading.current?.focus();
  }, [detailId]);

  function detailLink(type: Detail["type"], id: string) {
    return linkOptions({
      to: "/",
      search: { ...primarySearch, [type]: id },
      resetScroll: false,
    });
  }

  function renderReplyLink(message: Message, rememberScroll: () => void) {
    const thread = discussions.get(message.id);
    const count = thread && replyCounts.get(thread.id);
    return (
      <Link
        to="/"
        search={{ channel: channel.id, replyTo: message.id }}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          lastFocused.current = event.currentTarget;
          rememberScroll();
        }}
        resetScroll={false}
        className="w-fit text-ui-sm font-[650] underline"
      >
        {count ? `${count} ${count === 1 ? "reply" : "replies"}` : "Reply"}
      </Link>
    );
  }

  /** The message's own references and the tasks created from it, each once. */
  function renderLinks(message: Message) {
    const links = [...message.references, ...(linkedTasks.get(message.id) ?? [])];
    const unique = new Map(links.map((link) => [`${link.type}:${link.id}`, link]));
    return [...unique.values()].map(renderReference);
  }

  function renderTaskControl(message: Message) {
    return (
      <MessageTaskControl
        message={message}
        projects={projects}
        onCreate={({ projectId, title }) =>
          store.createTask({ projectId, title, source: { type: "message", id: message.id } })
        }
      />
    );
  }

  function renderReference(reference: ResourceRef) {
    if (reference.type !== "task" && reference.type !== "page") return null;
    const target = findDetail({ [reference.type]: reference.id });
    if (!target) return null;
    const { type, record } = target;
    return (
      <ResourceLink
        key={record.id}
        {...detailLink(type, record.id)}
        kicker={type === "task" ? `Task · ${taskStatusLabels[record.status]}` : "Page"}
        label={record.title}
        selected={record.id === detailId}
      />
    );
  }

  return (
    <div
      onFocus={(event) => {
        // Only controls. Headings and containers take focus from scripts, not from the user.
        const { target } = event;
        if (target.tabIndex >= 0 && !target.closest("aside")) lastFocused.current = target;
      }}
    >
      <WorkspaceFrame
        density="spacious"
        title={store.workspace.name}
        navLabel="Workspace"
        nav={
          <>
            <NavSection title="Channels">
              {channels.map(({ id, name }) => (
                <NavLink
                  key={id}
                  to="/"
                  search={{ channel: id }}
                  label={`#${name}`}
                  selected={!project && id === channel.id}
                />
              ))}
            </NavSection>
            <NavSection title="Projects">
              {projects.map(({ id, name }) => (
                <NavLink
                  key={id}
                  to="/"
                  search={{ project: id }}
                  label={name}
                  selected={id === project?.id}
                />
              ))}
            </NavSection>
            <NavSection title="Tasks">
              {tasks.map(({ id, title, status }) => (
                <NavLink
                  key={id}
                  {...detailLink("task", id)}
                  label={title}
                  meta={taskStatusLabels[status]}
                  selected={id === detailId}
                />
              ))}
            </NavSection>
            <NavSection title="Pages">
              {pages.map(({ id, title }) => (
                <NavLink
                  key={id}
                  {...detailLink("page", id)}
                  label={title}
                  selected={id === detailId}
                />
              ))}
            </NavSection>
          </>
        }
      >
        <SplitView
          primary={
            project ? (
              <ProjectBoard
                project={project}
                tasks={tasks}
                headingRef={heading}
                addTask={
                  <AddTaskControl
                    onCreate={(title) => store.createTask({ projectId: project.id, title })}
                  />
                }
                renderTask={(task) => (
                  <BoardCard
                    task={task}
                    channels={channels}
                    threads={threads}
                    search={detailLink("task", task.id).search}
                    selected={task.id === detailId}
                  />
                )}
              />
            ) : (
              <ChannelView
                key={channel.id}
                channel={channel}
                messages={messages ?? []}
                actors={actors}
                headingRef={heading}
                focusedMessageId={search.message}
                renderLinks={renderLinks}
                renderActions={(message, rememberScroll) => (
                  <div className="flex flex-wrap items-baseline gap-x-row-x gap-y-stack">
                    {renderReplyLink(message, rememberScroll)}
                    {renderTaskControl(message)}
                  </div>
                )}
                panelOpen={!!detailId}
                defaultDraft={drafts.current.get(channel.id)}
                onDraftChange={(draft) => drafts.current.set(channel.id, draft)}
                onSend={(text) => store.postMessage(container, text)}
              />
            )
          }
          panel={
            original ? (
              <DetailPanel
                key={original.id}
                kind="Thread"
                title={discussion?.title ?? `Replies in #${channel.name}`}
                primarySearch={primarySearch}
                focusHeading={!search.message}
              >
                <ThreadView
                  original={original}
                  thread={discussion}
                  actors={actors}
                  focusedMessageId={search.message}
                  renderLinks={renderLinks}
                  renderActions={renderTaskControl}
                  defaultDraft={replyDrafts.current.get(original.id)}
                  onDraftChange={(draft) => replyDrafts.current.set(original.id, draft)}
                  onSend={(text) => {
                    if (discussion) store.postMessage({ type: "thread", id: discussion.id }, text);
                    else store.startThread({ type: "message", id: original.id }, text);
                  }}
                />
              </DetailPanel>
            ) : (
              detail && (
                <DetailPanel
                  key={detail.record.id}
                  kind={detail.type === "task" ? "Task" : "Page"}
                  title={detail.record.title}
                  primarySearch={primarySearch}
                >
                  {detail.type === "task" ? (
                    <TaskPanel
                      task={detail.record}
                      actors={actors}
                      channels={channels}
                      threads={threads}
                      renderReference={renderReference}
                      onStatusChange={(status) => store.moveTask(detail.record.id, status)}
                    />
                  ) : (
                    <PageDetail
                      sections={store.pageSections.get(detail.record.id) ?? []}
                      linkedTasks={tasks.filter(({ references }) =>
                        references.some(
                          ({ type, id }) => type === "page" && id === detail.record.id,
                        ),
                      )}
                      renderReference={renderReference}
                    />
                  )}
                </DetailPanel>
              )
            )
          }
        />
      </WorkspaceFrame>
    </div>
  );
}

/**
 * Where the message a task was created from is: its channel and, for a reply, the message that
 * started its thread. Undefined when the task has no source or it is no longer in a channel.
 */
function useTaskSource(task: Task, channels: Channel[], threads: Thread[]) {
  const reference = task.references.find((reference) => reference.type === "message");
  const { data: message } = useLiveQuery({
    query: (q) => (reference ? messageQuery(reference.id)(q) : undefined),
  });
  const thread =
    message?.container.type === "thread"
      ? threads.find(({ id }) => id === message.container.id)
      : undefined;
  const { data: original } = useLiveQuery({
    query: (q) =>
      thread?.anchor?.type === "message" ? messageQuery(thread.anchor.id)(q) : undefined,
  });
  const root = thread ? original : message;
  const channel =
    root?.container.type === "channel"
      ? channels.find(({ id }) => id === root.container.id)
      : undefined;
  if (!message || !root || !channel) return undefined;
  return {
    message,
    channel,
    inThread: !!thread,
    search: {
      channel: channel.id,
      ...(thread ? { replyTo: root.id } : {}),
      message: message.id,
    } satisfies HomeSearch,
  };
}

function sourcePlace(source: NonNullable<ReturnType<typeof useTaskSource>>) {
  return `${source.inThread ? "a thread in " : ""}#${source.channel.name}`;
}

function BoardCard({
  task,
  channels,
  threads,
  search,
  selected,
}: {
  task: Task;
  channels: Channel[];
  threads: Thread[];
  search: HomeSearch;
  selected: boolean;
}) {
  const source = useTaskSource(task, channels, threads);
  return (
    <ResourceLink
      to="/"
      search={search}
      resetScroll={false}
      kicker={source ? `Task · From ${sourcePlace(source)}` : "Task"}
      label={task.title}
      selected={selected}
    />
  );
}

function TaskPanel({
  task,
  actors,
  channels,
  threads,
  renderReference,
  onStatusChange,
}: {
  task: Task;
  actors: Actor[];
  channels: Channel[];
  threads: Thread[];
  renderReference: (reference: ResourceRef) => ReactNode;
  onStatusChange: (status: Task["status"]) => void;
}) {
  const { data: project } = useLiveQuery({ query: projectQuery(task.projectId) });
  const source = useTaskSource(task, channels, threads);
  const author = actors.find(({ id }) => id === source?.message.authorId);

  return (
    project && (
      <TaskDetail
        task={task}
        project={project}
        assignee={actors.find(({ id }) => id === task.assigneeId)}
        source={
          source &&
          author && {
            message: source.message,
            author,
            place: sourcePlace(source),
            link: (
              <Link to="/" search={source.search} className="w-fit underline">
                Go to message
              </Link>
            ),
          }
        }
        renderReference={renderReference}
        onStatusChange={onStatusChange}
      />
    )
  );
}

function NavSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mb-4">
      <h2 className="px-row-x pb-1 text-ui-sm font-[650] text-text-muted">{title}</h2>
      {children}
    </section>
  );
}

function DetailPanel({
  kind,
  title,
  primarySearch,
  focusHeading = true,
  children,
}: {
  kind: string;
  title: string;
  primarySearch: Pick<HomeSearch, "channel" | "project">;
  /** False when something inside the panel takes focus instead, such as a linked message. */
  focusHeading?: boolean;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusHeading) heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <aside aria-labelledby="detail-heading" className="h-full overflow-auto px-row-x py-row-y">
      <div className="flex items-baseline justify-between gap-stack">
        <p className="text-ui-sm text-text-muted">{kind}</p>
        {/* Replaces the entry, so Back doesn't reopen what was just closed. */}
        <Link
          to="/"
          search={primarySearch}
          replace
          resetScroll={false}
          aria-label={`Close ${kind.toLowerCase()}`}
          className="underline"
        >
          Close
        </Link>
      </div>
      <div className="mt-stack grid gap-row-x">
        <h2
          id="detail-heading"
          ref={heading}
          tabIndex={-1}
          className="text-ui-lg font-bold wrap-anywhere"
        >
          {title}
        </h2>
        {children}
      </div>
    </aside>
  );
}
