"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { useAction } from "convex/react";

import Todos from "@/components/todos/Todos";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { useAddTask } from "@/components/add-tasks/AddTaskProvider";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import { isNeonDataBackend } from "@/lib/data/backend";
import type { TodoDto } from "@/lib/data/types";
import { neonApi } from "@/lib/query/api-client";

type SearchStatus = "idle" | "loading" | "done" | "error";
type SearchTodo = Doc<"todos"> | TodoDto;

/** Runs the semantic search for `searchQuery` and lists the open matches. */
const SearchResults = ({ searchQuery }: { searchQuery: string }) => {
  const [searchResults, setSearchResults] = useState<SearchTodo[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const { openAddTask } = useAddTask();
  const neon = isNeonDataBackend();

  const vectorSearch = useAction(api.queries.search.searchTasks);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setStatus("idle");
      return undefined;
    }

    let isCurrent = true;
    setSearchResults([]);
    setStatus("loading");

    const run = neon
      ? neonApi.search.tasks(searchQuery)
      : vectorSearch({ query: searchQuery });

    run
      .then((results) => {
        if (isCurrent) {
          setSearchResults(results as SearchTodo[]);
          setStatus("done");
        }
      })
      .catch(() => {
        if (isCurrent) {
          setStatus("error");
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [searchQuery, vectorSearch, neon]);

  const openResults = searchResults.filter((item) => !item.isCompleted);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Search"
        title={
          <>
            Results for{" "}
            <span className="text-brand-accentDark">
              &ldquo;{searchQuery}&rdquo;
            </span>
          </>
        }
      />

      <div className="surface-paper px-3 sm:px-4">
        {status === "loading" && (
          <div className="flex items-center gap-2 px-1 py-8 text-sm text-brand-muted">
            <Loader2
              className="h-5 w-5 animate-spin text-brand-accentDark"
              aria-hidden
            />
            Searching your tasks…
          </div>
        )}
        {status === "error" && (
          <p className="px-1 py-8 text-sm text-destructive" role="alert">
            Search is unavailable right now. Please try again in a moment.
          </p>
        )}
        {status === "done" && openResults.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-1 py-10 text-center">
            <Search className="h-5 w-5 text-brand-muted" aria-hidden />
            <p className="text-sm text-brand-muted">
              No open tasks match this search.
            </p>
            <Button
              type="button"
              onClick={() => openAddTask({ taskName: searchQuery })}
              className="gap-2 bg-brand-accent text-brand-ink hover:bg-brand-accentLight"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Create &ldquo;{searchQuery}&rdquo; as a task
            </Button>
          </div>
        )}
        {status === "done" && openResults.length > 0 && (
          <Todos items={openResults} />
        )}
      </div>
    </div>
  );
};

export default SearchResults;
