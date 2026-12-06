import { Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Medicine } from "@/lib/medpath/contracts";

interface Props {
  disabled: boolean;
  catalogCount: number | null;
  selectedIds: string[];
  search: (query: string) => Promise<Medicine[]>;
  onPick: (medicine: Medicine) => void;
}

const KIND_LABEL: Record<Medicine["kind"], string> = {
  drug: "Medicine",
  food: "Food or drink",
  supplement: "Supplement",
  exposure: "Exposure",
};

/** Bold the part of `text` that the user has typed. */
function mark(text: string, query: string): ReactNode {
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (!query || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <b>{text.slice(at, at + query.length)}</b>
      {text.slice(at + query.length)}
    </>
  );
}

/** What to show for a hit: the brand name the user typed, with the generic it belongs to. */
function label(medicine: Medicine, query: string): { main: ReactNode; sub: string | null } {
  const q = query.trim().toLowerCase();
  if (medicine.name.toLowerCase().includes(q)) return { main: mark(medicine.name, query.trim()), sub: null };
  const brand = medicine.synonyms.find((s) => s.toLowerCase().includes(q));
  if (brand) return { main: mark(brand, query.trim()), sub: `brand of ${medicine.name}` };
  return { main: medicine.name, sub: null };
}

export function MedPicker({ disabled, catalogCount, selectedIds, search, onPick }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Medicine[]>([]);
  const [searched, setSearched] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const latest = useRef(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearched(false);
      return;
    }
    const ticket = ++latest.current;
    const timer = setTimeout(() => {
      search(trimmed)
        .then((found) => {
          if (ticket !== latest.current) return;
          setResults(found);
          setSearched(true);
          setActive(0);
        })
        .catch(() => {
          if (ticket !== latest.current) return;
          setResults([]);
          setSearched(true);
        });
    }, 60);
    return () => clearTimeout(timer);
  }, [query, search]);

  const choose = (medicine: Medicine) => {
    if (selectedIds.includes(medicine.id)) return;
    onPick(medicine);
    setQuery("");
    setResults([]);
    setSearched(false);
    inputRef.current?.focus();
  };

  const showPanel = open && query.trim().length > 0 && searched;

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">
        Add a medicine, supplement or food
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 sm:left-6 size-[22px] -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          ref={inputRef}
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && results[active] ? `${listId}-${results[active]!.id}` : undefined}
          autoComplete="off"
          disabled={disabled}
          value={query}
          placeholder={disabled ? "Loading the interaction graph..." : "Search, e.g. Zocor"}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (event.key === "Enter" && showPanel && results[active]) {
              event.preventDefault();
              choose(results[active]!);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
          className="h-[68px] w-full rounded-[14px] border-2 border-input bg-card pl-12 pr-4 sm:pl-14 text-base outline-none sm:pr-6 sm:text-xl transition placeholder:text-muted-foreground/80 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/10 disabled:cursor-wait disabled:opacity-70"
        />
      </div>
      {showPanel && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-2 max-h-80 w-full overflow-auto rounded-[14px] border border-border bg-popover p-2 shadow-[0_12px_32px_-8px_rgba(22,35,42,0.19)]"
        >
          {results.length === 0 ? (
            <li className="px-4 py-3 text-sm text-muted-foreground">
              No match for &ldquo;{query.trim()}&rdquo;. This demo covers {catalogCount ?? "a small set of"} common
              medicines, supplements and foods. Try a generic or brand name.
            </li>
          ) : (
            results.map((medicine, index) => {
              const already = selectedIds.includes(medicine.id);
              const { main, sub } = label(medicine, query);
              return (
                <li
                  key={medicine.id}
                  id={`${listId}-${medicine.id}`}
                  role="option"
                  aria-selected={index === active}
                  aria-disabled={already}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    choose(medicine);
                  }}
                  onMouseEnter={() => setActive(index)}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-4 py-3 ${
                    index === active ? "bg-primary/10" : ""
                  } ${already ? "opacity-50" : ""}`}
                >
                  <span className="text-base">{main}</span>
                  {sub && <span className="text-[13px] text-muted-foreground">{sub}</span>}
                  <span
                    className={`ml-auto shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      index === active ? "bg-card text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {already ? "On your list" : KIND_LABEL[medicine.kind]}
                  </span>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
