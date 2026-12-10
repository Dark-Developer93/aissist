import AppShell from "@/components/nav/AppShell";
import SearchResults from "@/components/search/SearchResults";

/** Route params arrive URL-encoded ("buy%20milk"); decode them safely. */
function decodeSearchParam(value: string | undefined): string {
  if (!value) {
    return "";
  }
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// A server component like the other /loggedin pages, so only the results
// list ships as client JS (the page used to be "use client", which pulled
// the whole sidebar and mobile nav into this route's bundle).
const SearchPage = ({ params }: { params: { searchQuery: string } }) => {
  const searchQuery = decodeSearchParam(params.searchQuery);

  return (
    <AppShell navTitle="Search" navLink="/loggedin">
      <SearchResults searchQuery={searchQuery} />
    </AppShell>
  );
};

export default SearchPage;
