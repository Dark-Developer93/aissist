"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAction } from "convex/react";

import Todos from "@/components/todos/Todos";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";

type SearchStatus = "idle" | "loading" | "done" | "error";

/** Runs the semantic search for `searchQuery` and lists the open matches. */
const SearchResults = ({ searchQuery }: { searchQuery: string }) => {
  const [searchResults, setSearchResults] = useState<Doc<"todos">[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");

  const vectorSearch = useAction(api.queries.search.searchTasks);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setStatus("idle");
      return undefined;
    }

    // Ignore results from a search that was superseded by a newer query.
    let isCurrent = true;
    setSearchResults([]);
    setStatus("loading");

    vectorSearch({ query: searchQuery })
      .then((results) => {
        if (isCurrent) {
          setSearchResults(results);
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
  }, [searchQuery, vectorSearch]);

  const openResults = searchResults.filter((item) => !item.isCompleted);

  return (
    <div className="xl:px-40">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold md:text-2xl">
          Search results for <span>&ldquo;{searchQuery}&rdquo;</span>
        </h1>
      </div>

      <div className="flex flex-col gap-1 py-4">
        {status === "loading" && (
          <div className="flex items-center gap-2 text-sm text-foreground/70">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            Searching your tasks
          </div>
        )}
        {status === "error" && (
          <p className="text-sm text-destructive">
            Search is unavailable right now. Please try again in a moment.
          </p>
        )}
        {status === "done" && openResults.length === 0 && (
          <p className="text-sm text-foreground/70">
            No open tasks match this search.
          </p>
        )}
        {status === "done" && openResults.length > 0 && (
          <Todos items={openResults} />
        )}
      </div>
    </div>
  );
};

export default SearchResults;
