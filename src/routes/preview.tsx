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
    <main className="preview-page">
      <header className="preview-notes">
        <p className="preview-kicker">
          <Link to="/" className="preview-home-link">
            Warped Threads
          </Link>
          {" · "}
          Isolated preview
        </p>
        <h1>Compact and spacious density</h1>
        <p>
          The same conversation and linked task, rendered twice with the shared primitives. This is
          not the workspace shell: layout, history and resource navigation stay with that work.
        </p>
      </header>

      <div className="preview-compare">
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
      className="density-sample"
      data-density={density}
      aria-labelledby={`${density}-heading`}
    >
      <header className="density-sample-header">
        <p className="preview-kicker">{density === "compact" ? "Compact" : "Spacious"}</p>
        <h2 id={`${density}-heading`}>#{selectedChannel?.name}</h2>
        <p>
          Thread on the authentication report, with the investigation task linked from the
          conversation.
        </p>
      </header>

      <div className="density-sample-layout">
        <nav className="density-sample-nav" aria-label={`${density} channels`}>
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

        <div className="density-sample-thread">
          <div className="density-sample-messages">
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
                  linkedTask={linkedTask}
                  selected={message.id === selectedMessageId}
                  taskSelected={taskSelected}
                  onSelect={(selected) => {
                    setSelectedMessageId(selected.id);
                    setTaskSelected(false);
                  }}
                  onSelectTask={selectTask}
                />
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

          <aside className="density-sample-task" aria-label="Linked task">
            <p className="preview-kicker">Linked task</p>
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
    <section className="preview-notes" aria-labelledby="density-notes-heading">
      <h2 id="density-notes-heading">Density trade-offs</h2>
      <ul>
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
          No default density is chosen here. The primitives read spacing and type from the density
          container so the workspace shell can pick a value later.
        </li>
      </ul>
    </section>
  );
}
