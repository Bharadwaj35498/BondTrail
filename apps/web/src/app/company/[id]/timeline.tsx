"use client";

import { useState, useRef } from "react";
import { FileText, Landmark } from "lucide-react";
import { SaveEvidence } from "@/components/save-evidence";
import { money, type Entry } from "@/lib/data";

const tracks = [
  { kind: "purchase", label: "Bond purchases", icon: Landmark },
  { kind: "award", label: "Contract awards", icon: FileText },
] as const;

export default function Timeline({
  entries,
  companyId,
  companyName,
  initialEvent,
}: {
  entries: Entry[];
  companyId: string;
  companyName: string;
  initialEvent?: number;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [selectedId, setSelectedId] = useState(initialEvent);
  const days = new Map<string, Entry[]>();
  const invalidRange = Boolean(start && end && start > end);
  for (const entry of entries) {
    if ((start && entry.date < start) || (end && entry.date > end)) continue;
    const day = days.get(entry.date);
    if (day) day.push(entry);
    else days.set(entry.date, [entry]);
  }

  const selected = entries.find(
    (entry) =>
      entry.match_id === selectedId &&
      (!start || entry.date >= start) &&
      (!end || entry.date <= end),
  );
  const award = selected?.kind === "award";
  const reference =
    typeof selected?.award_reference === "string"
      ? selected.award_reference
      : undefined;
  const awardIndex =
    typeof selected?.award_index === "number"
      ? selected.award_index
      : undefined;
  const source =
    selected &&
    selected.source_url + (selected.page ? "#page=" + selected.page : "");
  const localSource =
    selected &&
    (award
      ? "/api/v1/sources/release/" + selected.source_row
      : "/api/v1/sources/" +
        selected.source_file +
        (selected.page ? "#page=" + selected.page : ""));
  const citation =
    selected &&
    selected.source_file +
      " · row " +
      selected.source_row +
      (selected.page ? " · page " + selected.page : "") +
      (award && awardIndex !== undefined ? " · award " + (awardIndex + 1) : "");

  return (
    <>
      <p>
        Browse dated records in order. Recorded value in INR. Select an event to
        view the source or save it. Scroll within a date to see additional
        records.
      </p>
      <div className="toolbar timeline-filters">
        <label className="investigation-field">
          From
          <input
            type="date"
            value={start}
            onChange={(event) => setStart(event.target.value)}
          />
        </label>
        <label className="investigation-field">
          Through
          <input
            type="date"
            value={end}
            onChange={(event) => setEnd(event.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={!start && !end}
          onClick={() => {
            setStart("");
            setEnd("");
          }}
        >
          Clear dates
        </button>
      </div>
      {invalidRange ? (
        <p role="status">Choose an end date on or after the start date.</p>
      ) : !days.size ? (
        <p role="status">No events in this date range.</p>
      ) : (
        <>
          <div className="jump">
            <button
              onClick={() =>
                track.current?.scrollBy({
                  left: -Math.max(150, track.current.clientWidth - 185),
                })
              }
            >
              ← Earlier
            </button>
            <span>{days.size} event dates</span>
            <button
              onClick={() =>
                track.current?.scrollBy({
                  left: Math.max(150, track.current.clientWidth - 185),
                })
              }
            >
              Later →
            </button>
          </div>
          <div
            ref={track}
            className="scroll timeline-scroll"
            tabIndex={0}
            role="region"
            aria-label="Company event timeline"
          >
            <table className="timeline-tracks">
              <thead>
                <tr>
                  <th scope="col">Event track</th>
                  {[...days.keys()].map((date) => (
                    <th key={date} scope="col">
                      <time dateTime={date}>{date}</time>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tracks.map(({ kind, label, icon: Icon }) => (
                  <tr key={kind} data-kind={kind}>
                    <th scope="row">
                      <Icon size={16} aria-hidden="true" />
                      {label}
                    </th>
                    {[...days].map(([date, day]) => {
                      const events = day.filter((entry) => entry.kind === kind);
                      return (
                        <td key={date}>
                          {events.length > 1 && (
                            <small>{events.length} records</small>
                          )}
                          <div className="day-events">
                            {events.map((entry) => (
                              <button
                                type="button"
                                key={entry.match_id}
                                aria-pressed={selectedId === entry.match_id}
                                aria-label={
                                  label +
                                  " · " +
                                  entry.date +
                                  " · " +
                                  money(entry.paise) +
                                  " · row " +
                                  entry.source_row +
                                  (typeof entry.award_index === "number"
                                    ? " · award " + (entry.award_index + 1)
                                    : "")
                                }
                                onClick={() => setSelectedId(entry.match_id)}
                              >
                                {money(entry.paise)}
                              </button>
                            ))}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {selected && source && citation && (
        <article
          key={selected.match_id}
          data-kind={award ? "Contract award" : "Bond purchase"}
          className="notice"
          aria-label="Selected timeline event"
        >
          <h3>{award ? "Contract award" : "Bond purchase"}</h3>
          <p>
            {selected.date} · {money(selected.paise)} ·{" "}
            {selected.buyer || selected.redemption?.name || selected.name}
          </p>
          {award && typeof selected.title === "string" && (
            <p>{selected.title}</p>
          )}
          <p>{citation}</p>
          <p>
            <a href={localSource} target="_blank" rel="noopener">
              View verified copy ↗
            </a>{" "}
            · <a href={source}>Open original source ↗</a>
          </p>
          <SaveEvidence
            key={selected.match_id}
            record={{
              id: award
                ? "award:" +
                  (reference ??
                    selected.source_file +
                      ":" +
                      selected.source_row +
                      ":" +
                      (awardIndex ?? 0))
                : "bond:" + selected.source_file + ":" + selected.source_row,
              kind: award ? "Contract award" : "Bond purchase",
              title:
                award && typeof selected.title === "string" && selected.title
                  ? selected.title
                  : companyName,
              date: selected.date,
              paise: selected.paise,
              citation,
              sourceUrl: source,
              localSource,
              recordPath: reference
                ? "/procurement?award=" + reference
                : "/company/" +
                  companyId +
                  "?view=timeline&event=" +
                  selected.match_id,
            }}
          />
        </article>
      )}
    </>
  );
}
