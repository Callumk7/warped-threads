import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-4xl font-bold">Warped Threads</h1>
      <p className="mt-4 text-lg">A workspace for conversations and project work.</p>
      <p className="mt-6">
        <Link to="/preview" className="preview-home-link">
          Open the density preview
        </Link>
      </p>
    </main>
  );
}
