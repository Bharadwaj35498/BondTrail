"use client";

import { Masthead } from "@/app/masthead";
import { useEffect, useState } from "react";
import {
  exportFolder,
  readFolders,
  updateFolders,
  type Investigation,
} from "@/lib/investigations";
import { money } from "@/lib/data";

export default function Investigations() {
  const [folders, setFolders] = useState<Investigation[] | null>(null);
  const [selected, setSelected] = useState("");
  const [kind, setKind] = useState("All");
  const [editing, setEditing] = useState("");
  const [term, setTerm] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const refresh = () => {
      try {
        setFolders(readFolders());
        setError("");
      } catch {
        setError("Saved investigations could not be read in this browser.");
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  const folder = folders?.find((item) => item.id === selected) ?? folders?.[0];

  const visible =
    folder?.records.filter(
      (r) =>
        r.id === editing ||
        ((kind === "All" || r.kind === kind) &&
          [r.title, r.citation, r.date, r.notes]
            .join(" ")
            .toLowerCase()
            .includes(term.toLowerCase().trim())),
    ) ?? [];
  function resetFilters() {
    setKind("All");
    setTerm("");
  }
  function change(edit: (current: Investigation[]) => Investigation[]) {
    try {
      setFolders(updateFolders(edit));
      setError("");
      return true;
    } catch {
      setError("Your changes could not be saved in this browser.");
      return false;
    }
  }

  function editFolder(
    id: string,
    edit: (current: Investigation) => Investigation,
  ) {
    change((items) =>
      items.map((item) => (item.id === id ? edit(item) : item)),
    );
  }

  return (
    <section className="workspace investigations">
      <Masthead kind="investigations">
        <p className="kicker">Private workspace · This browser</p>
        <h1>Investigations</h1>
        <p className="lead">
          Collect awards and bond purchases, annotate the evidence, and export
          your sources.
        </p>
      </Masthead>

      {error && <p role="alert">{error}</p>}
      <form
        className="toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          const id = crypto.randomUUID();
          if (
            change((items) => [
              ...items,
              { id, name: name.trim(), notes: "", records: [] },
            ])
          ) {
            resetFilters();
            setSelected(id);
            setName("");
          }
        }}
      >
        <label className="investigation-field">
          New folder name
          <input
            required
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button>Create folder</button>
      </form>
      {folders && folder ? (
        <>
          <label className="investigation-field">
            Investigation folder
            <select
              value={folder.id}
              onChange={(event) => {
                resetFilters();
                setSelected(event.target.value);
              }}
            >
              {folders.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <h2>{folder.name}</h2>
          <label className="investigation-field">
            Folder notes
            <textarea
              value={folder.notes}
              rows={3}
              onChange={(event) => {
                const notes = event.target.value;
                editFolder(folder.id, (current) => ({ ...current, notes }));
              }}
            />
          </label>
          <button
            className="investigation-button"
            disabled={!folder.records.length}
            onClick={() => exportFolder(folder)}
          >
            Export evidence CSV
          </button>
          {folder.records.length === 0 && (
            <p>
              Save an award from <a href="/procurement">Procurement</a> or a
              bond purchase from a <a href="/search">company record</a>.
            </p>
          )}
          {!!folder.records.length && (
            <div className="toolbar">
              <label>
                Search notes and records
                <input
                  type="search"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                />
              </label>
              <label>
                Record type
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  {["All", "Bond purchase", "Contract award"].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <button onClick={resetFilters}>Reset</button>
              <span role="status">
                {visible.length} of {folder.records.length} records · Export
                includes all
              </span>
            </div>
          )}
          {visible.map((record) => (
            <article className="notice" data-kind={record.kind} key={record.id}>
              <h3>{record.title}</h3>
              <p>
                {record.kind} · {record.date} ·{" "}
                {record.paise === null
                  ? record.reportedValue + " (currency unspecified)"
                  : money(record.paise)}
              </p>
              <p>{record.citation}</p>
              <p>
                <a
                  href={record.localSource || record.sourceUrl}
                  target="_blank"
                  rel="noopener"
                >
                  Original source
                </a>{" "}
                · <a href={record.recordPath}>Open in BondTrail</a>
              </p>
              <label className="investigation-field">
                Record notes
                <textarea
                  value={record.notes}
                  onFocus={() => setEditing(record.id)}
                  onBlur={() => setEditing("")}
                  rows={2}
                  onChange={(event) => {
                    const notes = event.target.value;
                    editFolder(folder.id, (current) => ({
                      ...current,
                      records: current.records.map((item) =>
                        item.id === record.id ? { ...item, notes } : item,
                      ),
                    }));
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  editFolder(folder.id, (current) => ({
                    ...current,
                    records: current.records.filter(
                      (item) => item.id !== record.id,
                    ),
                  }))
                }
              >
                Remove record
              </button>
            </article>
          ))}
        </>
      ) : (
        folders && (
          <div className="notice">
            <h2>Your first investigation</h2>
            <p>
              Give your folder a name above. Open an award or a bond purchase
              and choose “Save to investigation”.
            </p>
            <a href="/procurement">Browse awards ↗</a> ·{" "}
            <a href="/search">Find companies ↗</a>
          </div>
        )
      )}
    </section>
  );
}
