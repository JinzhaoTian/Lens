import { useLibraryStore } from "../../store/useLibraryStore";

const PICK_OPTIONS = [
  { value: "all", label: "All" },
  { value: "unflagged", label: "Unflagged" },
  { value: "picked", label: "Picked" },
  { value: "rejected", label: "Rejected" },
] as const;

const TYPE_OPTIONS = [
  { value: "all", label: "All Types" },
  { value: "raw", label: "RAW" },
  { value: "jpeg", label: "JPEG" },
] as const;

const SORT_OPTIONS = [
  { value: "capture_time", label: "Capture Time" },
  { value: "filename", label: "Filename" },
  { value: "file_size", label: "File Size" },
  { value: "rating", label: "Rating" },
] as const;

/// Filter bar for sorting and filtering the photo grid.
export default function FilterBar() {
  const {
    filterCriteria,
    setFilterCriteria,
    resetFilter,
    sortCriteria,
    setSortCriteria,
    imageList,
  } = useLibraryStore();

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilterCriteria({ searchQuery: e.target.value });
    // If query is not empty, trigger server-side search
    if (e.target.value.trim()) {
      // invoke("search", { query: e.target.value }).then(...)
    }
  };

  return (
    <div className="flex items-center gap-3 px-4 h-full text-sm">
      {/* Pick status filter */}
      <div className="flex items-center gap-1 bg-bg-primary rounded-md p-0.5">
        {PICK_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            className={`px-2 py-0.5 rounded text-xs transition-colors ${
              filterCriteria.pickStatus === opt.value
                ? "bg-blue-500/30 text-blue-300"
                : "text-text-secondary hover:text-white"
            }`}
            onClick={() => setFilterCriteria({ pickStatus: opt.value as never })}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Separator */}
      <div className="w-px h-4 bg-border-color" />

      {/* File type filter */}
      <div className="flex items-center gap-1 bg-bg-primary rounded-md p-0.5">
        {TYPE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            className={`px-2 py-0.5 rounded text-xs transition-colors ${
              filterCriteria.fileType === opt.value
                ? "bg-blue-500/30 text-blue-300"
                : "text-text-secondary hover:text-white"
            }`}
            onClick={() => setFilterCriteria({ fileType: opt.value as never })}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Separator */}
      <div className="w-px h-4 bg-border-color" />

      {/* Sort */}
      <select
        className="bg-bg-primary text-xs text-text-secondary px-2 py-1 rounded border border-border-color outline-none focus:border-blue-500"
        value={sortCriteria.key}
        onChange={(e) =>
          setSortCriteria({ key: e.target.value as never, order: sortCriteria.order })
        }
      >
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <button
        className={`text-xs px-1.5 py-0.5 rounded transition-colors ${
          sortCriteria.order === "asc"
            ? "bg-blue-500/30 text-blue-300"
            : "text-text-secondary hover:text-white"
        }`}
        onClick={() =>
          setSortCriteria({
            ...sortCriteria,
            order: sortCriteria.order === "asc" ? "desc" : "asc",
          })
        }
      >
        {sortCriteria.order === "asc" ? "↑" : "↓"}
      </button>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Search */}
      <input
        type="text"
        placeholder="Search..."
        className="bg-bg-primary text-xs text-text-primary px-2 py-1 rounded border border-border-color outline-none focus:border-blue-500 w-40 placeholder:text-text-secondary"
        value={filterCriteria.searchQuery}
        onChange={handleSearch}
      />

      {/* Reset filter */}
      {filterCriteria.pickStatus !== "all" ||
      filterCriteria.fileType !== "all" ||
      filterCriteria.searchQuery ? (
        <button
          className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
          onClick={resetFilter}
        >
          Reset
        </button>
      ) : null}

      {/* Image count */}
      <span className="text-xs text-text-secondary whitespace-nowrap">
        {imageList.length > 0 ? `${imageList.length} photos` : ""}
      </span>
    </div>
  );
}
