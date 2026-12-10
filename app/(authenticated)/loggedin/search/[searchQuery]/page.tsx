import MobileNav from "@/components/nav/MobileNav";
import Sidebar from "@/components/nav/Sidebar";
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
    <div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
      <Sidebar />
      <div className="flex flex-col">
        <MobileNav />
        <main className="flex flex-1 flex-col gap-4 p-4 lg:px-8">
          <SearchResults searchQuery={searchQuery} />
        </main>
      </div>
    </div>
  );
};

export default SearchPage;
