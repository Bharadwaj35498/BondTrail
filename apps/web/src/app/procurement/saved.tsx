"use client";

import { useEffect, useState } from "react";

type SavedSearch = { label: string; url: string };
const storageKey = "bondtrail.procurement.searches";

export default function SavedSearches({ current }: { current: string }) {
  const [saved, setSaved] = useState<SavedSearch[]>([]);
  const [label, setLabel] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const rows: SavedSearch[] = JSON.parse(raw);
      setSaved(rows.filter((row) => row.url.startsWith("/procurement?")));
    } catch {
      setMessage("Saved searches could not be loaded.");
    }
  }, []);

  function update(rows: SavedSearch[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(rows));
      setSaved(rows);
      setMessage("");
    } catch {
      setMessage("This browser could not save the search.");
    }
  }

  return (
    <details className="notice">
      <summary>Saved searches</summary>
      <form
        className="toolbar procurement-filters"
        onSubmit={(event) => {
          event.preventDefault();
          const name = label.trim();
          if (!name) return;
          update([
            ...saved.filter((search) => search.label !== name),
            { label: name, url: current },
          ]);
          setLabel("");
        }}
      >
        <label>
          Search name
          <input
            value={label}
            maxLength={80}
            onChange={(event) => setLabel(event.target.value)}
            required
          />
        </label>
        <button>Save current filters</button>
      </form>
      {message && <p role="status">{message}</p>}
      {saved.length > 0 && (
        <ul>
          {saved.map((search) => (
            <li key={search.label}>
              <a href={search.url}>{search.label}</a>{" "}
              <button
                type="button"
                aria-label={"Remove " + search.label}
                onClick={() =>
                  update(saved.filter((entry) => entry.label !== search.label))
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <p>Saved on this browser.</p>
    </details>
  );
}
