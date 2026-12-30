import { Link, linkOptions } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { NavLink } from "#/components/nav-row";
import { ResourceLink } from "#/components/resource-link";
import { SplitView } from "#/components/split-view";
import { taskStatusLabels } from "#/components/task-link";
import { WorkspaceFrame } from "#/components/workspace-frame";
import { workspaceSample } from "#/data/workspace-sample";
import type { Channel } from "#/domain/channel";
import { messageSchema } from "#/domain/message";
import type { Page } from "#/domain/page";
import type { ResourceRef } from "#/domain/resource-ref";
import type { Task } from "#/domain/task";
import { ChannelView } from "#/features/channels/channel-view";
import { PageDetail } from "#/features/pages/page-detail";
import { TaskDetail } from "#/features/tasks/task-detail";

import type { HomeSearch } from "./-home-search";

const { workspace, viewer, actors, channels, project, tasks, pages, pageSections } =
  workspaceSample;

type Detail = { type: "task"; record: Task } | { type: "page"; record: Page };

function findDetail({ task: taskId, page: pageId }: HomeSearch): Detail | undefined {
  const task = tasks.find(({ id }) => id === taskId);
  if (task) return { type: "task", record: task };
  const page = pages.find(({ id }) => id === pageId);
  return page && { type: "page", record: page };
}

export function Home({ search }: { search: HomeSearch }) {
  const channel = channels.find(({ id }) => id === search.channel) ?? channels[0];
  const detail = findDetail(search);

  const [messages, setMessages] = useState(workspaceSample.messages);
  // Kept outside the composer, which remounts for each channel. Not rendered, so not state.
  const drafts = useRef(new Map<Channel["id"], string>());
  const heading = useRef<HTMLHeadingElement>(null);
  const lastFocused = useRef<HTMLElement>(null);

  // Closing a panel removes the focused element. Go back to what opened it, or to the channel
  // heading if that is gone, hidden or was never focused.
  const detailId = detail?.record.id;
  const previousDetailId = useRef(detailId);
  useEffect(() => {
    const closed = previousDetailId.current && !detailId;
    previousDetailId.current = detailId;
    if (!closed || (document.activeElement && document.activeElement !== document.body)) return;
    lastFocused.current?.focus();
    if (document.activeElement !== lastFocused.current) heading.current?.focus();
  }, [detailId]);

  function detailLink(type: Detail["type"], id: string) {
    return linkOptions({
      to: "/",
      search: { channel: channel.id, [type]: id },
      resetScroll: false,
    });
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

  function send(text: string) {
    const message = messageSchema.parse({
      id: `local-${messages.length + 1}`,
      container: { type: "channel", id: channel.id },
      authorId: viewer.id,
      text,
      createdAt: new Date().toISOString(),
      references: [],
    });
    setMessages((current) => [...current, message]);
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
        title={workspace.name}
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
                  selected={id === channel.id}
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
            <ChannelView
              key={channel.id}
              channel={channel}
              messages={messages.filter(
                ({ container }) => container.type === "channel" && container.id === channel.id,
              )}
              actors={actors}
              headingRef={heading}
              renderReference={renderReference}
              defaultDraft={drafts.current.get(channel.id)}
              onDraftChange={(draft) => drafts.current.set(channel.id, draft)}
              onSend={send}
            />
          }
          panel={
            detail && (
              <DetailPanel
                key={detail.record.id}
                kind={detail.type === "task" ? "Task" : "Page"}
                title={detail.record.title}
                channel={channel}
              >
                {detail.type === "task" ? (
                  <TaskDetail
                    task={detail.record}
                    project={project}
                    assignee={actors.find(({ id }) => id === detail.record.assigneeId)}
                    source={findSource(detail.record)}
                    renderReference={renderReference}
                  />
                ) : (
                  <PageDetail
                    sections={pageSections.get(detail.record.id) ?? []}
                    linkedTasks={tasks.filter(({ references }) =>
                      references.some(({ type, id }) => type === "page" && id === detail.record.id),
                    )}
                    renderReference={renderReference}
                  />
                )}
              </DetailPanel>
            )
          }
        />
      </WorkspaceFrame>
    </div>
  );
}

function findSource(task: Task) {
  const reference = task.references.find(({ type }) => type === "message");
  const message = workspaceSample.messages.find(({ id }) => id === reference?.id);
  const author = actors.find(({ id }) => id === message?.authorId);
  const channel = channels.find(({ id }) => id === message?.container.id);
  return message && author && channel && { message, author, channelName: channel.name };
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
  channel,
  children,
}: {
  kind: string;
  title: string;
  channel: Channel;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <aside aria-labelledby="detail-heading" className="h-full overflow-auto px-row-x py-row-y">
      <div className="flex items-baseline justify-between gap-stack">
        <p className="text-ui-sm text-text-muted">{kind}</p>
        {/* Replaces the entry, so Back doesn't reopen what was just closed. */}
        <Link
          to="/"
          search={{ channel: channel.id }}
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
