"use client";

import { useState } from "react";
import {
  readFolders,
  updateFolders,
  type EvidenceRecord,
  type Investigation,
} from "@/lib/investigations";

export function SaveEvidence({ record }: { record: EvidenceRecord }) {
  const [folders, setFolders] = useState<Investigation[]>([]);
  const [folderId, setFolderId] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  return (
    <details
      className="evidence-save"
      onToggle={(event) => {
        if (!event.currentTarget.open) return;
        try {
          setFolders(readFolders());
          setMessage("");
        } catch {
          setMessage("Saved folders could not be read in this browser.");
        }
      }}
    >
      <summary>Save to investigation</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          if (!folderId && !trimmed) return;
          let destination = "";
          try {
            const next = updateFolders((current) => {
              const existing = current.find((folder) => folder.id === folderId);
              if (folderId && !existing) throw new Error("Folder unavailable");
              const folder = existing ?? {
                id: crypto.randomUUID(),
                name: trimmed,
                notes: "",
                records: [],
              };
              destination = folder.name;
              if (!folder.records.some((item) => item.id === record.id)) {
                folder.records.push({ ...record, notes: "" });
              }
              return existing ? current : [...current, folder];
            });
            setFolders(next);
            setName("");
            setMessage("Saved to " + destination + ".");
          } catch {
            setMessage(
              "Could not save the record. Check browser storage or reopen the folder picker.",
            );
          }
        }}
      >
        <label>
          Folder
          <select
            value={folderId}
            onChange={(event) => setFolderId(event.target.value)}
          >
            <option value="">New investigation</option>
            {folders.map((folder) => (
              <option value={folder.id} key={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        </label>
        {!folderId && (
          <label>
            Folder name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={100}
            />
          </label>
        )}
        <button className="investigation-button" type="submit">
          Save record
        </button>
      </form>
      {message && (
        <p role="status">
          {message} <a href="/investigations">View investigations</a>
        </p>
      )}
    </details>
  );
}
