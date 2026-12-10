"use client";

import Link from "next/link";
import { FolderKanban, Hash } from "lucide-react";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import Loading from "@/components/loading/Loading";
import { PageHeader } from "@/components/ui/page-header";
import AddProjectDialog from "@/components/projects/AddProjectDialog";

export default function ProjectList() {
  const projects = useQuery(api.queries.projects.getProjects);

  if (projects === undefined) {
    return (
      <Loading
        title="Loading projects"
        description="Fetching your project list…"
      />
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Organize"
        title="Projects"
        description="Group tasks by project so Gemini can suggest what's missing."
        actions={<AddProjectDialog />}
      />
      {projects.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-brand-ink/15 px-4 py-14 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-ink/5 text-brand-accentDark">
            <FolderKanban className="h-5 w-5" aria-hidden />
          </div>
          <p className="font-display text-base font-semibold text-brand-ink">
            No projects yet
          </p>
          <p className="max-w-sm text-sm text-brand-muted">
            Create a project to keep related tasks together and unlock AI
            suggestions.
          </p>
        </div>
      ) : (
        <ul className="surface-paper divide-y divide-brand-ink/5">
          {projects.map((project: Doc<"projects">) => (
            <li key={project._id}>
              <Link
                href={`/loggedin/projects/${project._id}`}
                className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-brand-ink/[0.02]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-ink/5 text-brand-accentDark">
                  <Hash className="h-4 w-4" aria-hidden />
                </span>
                <span className="font-display text-base font-medium text-brand-ink">
                  {project.name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
