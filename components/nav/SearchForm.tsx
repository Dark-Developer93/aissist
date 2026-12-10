"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";

const SearchForm = () => {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const trimmedQuery = query.trim();
    if (trimmedQuery) {
      router.push(`/loggedin/search/${encodeURIComponent(trimmedQuery)}`);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="relative max-w-md">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted"
        aria-hidden
      />
      <Input
        type="search"
        placeholder="Search tasks…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search tasks"
        className="h-10 w-full rounded-full border-brand-ink/10 bg-brand-paper pl-9 shadow-none placeholder:text-brand-muted/80 focus-visible:ring-brand-accent"
      />
    </form>
  );
};

export default SearchForm;
