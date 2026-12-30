import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Composer } from "#/components/composer";
import { densities, type Density } from "#/components/density";
import { MessageRow } from "#/components/message-row";
import { NavRow } from "#/components/nav-row";
import { TaskLink } from "#/components/task-link";
import { actorById, densityPreviewSample } from "#/data/density-preview-sample";
import { messageSchema, type Message } from "#/domain/message";
import type { Task } from "#/domain/task";

export const Route = createFileRoute("/preview")({
  component: PreviewPage,
  head: () => ({
    meta: [{ title: "Density preview · Warped Threads" }],
  }),
});

function PreviewPage() {
  return (
    <main className="mx-auto grid max-w-[92rem] gap-3 p-6">
      <header className="grid gap-3">
        <p className="text-ui-sm text-text-muted">
          <Link to="/" className="text-text">
            Warped Threads
          </Link>
          {" · "}
          Isolated preview
        </p>
        <h1 className="text-[1.75rem]/[1.2] font-bold">Compact and spacious density</h1>
        <p>
          The same conversation and linked task, rendered twice with the shared primitives. This is
          not the workspace shell: layout, history and resource navigation stay with that work.
        </p>
      </header>

      <div className="grid items-start gap-5 min-[961px]:grid-cols-2">
        {densities.map((density) => (
          <DensitySample key={density} density={density} />
        ))}
      </div>

      <DensityNotes />
    </main>
  );
}

function DensitySample({ density }: { density: Density }) {
  const sample = densityPreviewSample;
  const [channelId, setChannelId] = useState(sample.channels[0]?.id ?? "development");
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(
    sample.messages[0]?.id ?? null,
  );
  const [taskSelected, setTaskSelected] = useState(false);
  const [drafts, setDrafts] = useState<Message[]>([]);

  const messages = useMemo(() => [...sample.messages, ...drafts], [drafts, sample.messages]);
  const selectedChannel =
    sample.channels.find((channel) => channel.id === channelId) ?? sample.channels[0];

  function selectTask(task: Task) {
    setTaskSelected(true);
    const source = messages.find((message) =>
      message.references.some((reference) => reference.type === "task" && reference.id === task.id),
    );
    if (source) {
      setSelectedMessageId(source.id);
    }
  }

  return (
    <section
      className="grid min-w-0 content-start gap-stack border border-border p-row-x text-ui"
      data-density={density}
      aria-labelledby={`${density}-heading`}
    >
      <header className="grid gap-stack">
        <p className="text-ui-sm text-text-muted">
          {density === "compact" ? "Compact" : "Spacious"}
        </p>
        <h2 id={`${density}-heading`} className="text-ui-lg font-bold wrap-anywhere">
          #{selectedChannel?.name}
        </h2>
        <p>
          Thread on the authentication report, with the investigation task linked from the
          conversation.
        </p>
      </header>

      <div className="grid gap-stack min-[961px]:grid-cols-[minmax(9rem,13rem)_minmax(0,1fr)]">
        <nav
          className="grid min-w-0 content-start gap-stack overflow-hidden border-border max-[960px]:border-b max-[960px]:pb-stack min-[961px]:border-r min-[961px]:pr-row-x"
          aria-label={`${density} channels`}
        >
          {sample.channels.map((channel) => (
            <NavRow
              key={channel.id}
              label={`#${channel.name}`}
              selected={channel.id === channelId}
              meta={channel.id === "development" ? "5" : undefined}
              onClick={() => setChannelId(channel.id)}
            />
          ))}
        </nav>

        <div className="grid min-w-0 content-start gap-stack">
          <div className="grid min-w-0 content-start gap-stack">
            {messages.map((message) => {
              const linkedTask = message.references.some(
                (reference) => reference.type === "task" && reference.id === sample.task.id,
              )
                ? sample.task
                : undefined;

              return (
                <MessageRow
                  key={`${density}-${message.id}`}
                  message={message}
                  author={actorById(sample, message.authorId)}
                  selected={message.id === selectedMessageId}
                  onSelect={(selected) => {
                    setSelectedMessageId(selected.id);
                    setTaskSelected(false);
                  }}
                >
                  {linkedTask ? (
                    <TaskLink task={linkedTask} selected={taskSelected} onSelect={selectTask} />
                  ) : null}
                </MessageRow>
              );
            })}
          </div>

          <Composer
            placeholder={`Reply in #${selectedChannel?.name ?? "development"}`}
            onSend={(text) => {
              const next = messageSchema.parse({
                id: `${density}-draft-${drafts.length + 1}`,
                container: { type: "thread", id: sample.thread.id },
                authorId: sample.actors.ada.id,
                text,
                createdAt: new Date().toISOString(),
                references: [],
              });
              setDrafts((current) => [...current, next]);
              setSelectedMessageId(next.id);
            }}
          />

          <aside className="grid gap-stack" aria-label="Linked task">
            <p className="text-ui-sm text-text-muted">Linked task</p>
            <TaskLink task={sample.task} selected={taskSelected} onSelect={selectTask} />
            <p>
              Assigned to {sample.actors.triage.name}. Created from the channel report and linked to{" "}
              {sample.page.title}.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}

function DensityNotes() {
  return (
    <section className="grid gap-3" aria-labelledby="density-notes-heading">
      <h2 id="density-notes-heading" className="text-xl/[1.3] font-[650]">
        Density trade-offs
      </h2>
      <ul className="list-disc pl-5">
        <li>
          Compact keeps more of the thread and channel list on screen, which helps when scanning
          several agent updates. The cost is tighter hit targets and earlier truncation of long
          channel and actor names.
        </li>
        <li>
          Spacious gives names, message text and the composer more room, so long titles wrap instead
          of clipping and keyboard focus is easier to see. Fewer messages fit without scrolling.
        </li>
        <li>
          Both densities use the same greyscale states: hover fill, selected bar or inset border,
          pressed fill, and a 2px focus outline. Status stays in words, not colour.
        </li>
        <li>
          The primitives read spacing and type from the density container. The workspace uses
          spacious for now; this comparison does not settle a final default.
        </li>
      </ul>
    </section>
  );
}
