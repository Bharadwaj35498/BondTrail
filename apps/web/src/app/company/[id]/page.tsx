import { Masthead } from "@/app/masthead";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SaveEvidence } from "@/components/save-evidence";
import { api, Profile, List, Entry, Edge, money } from "@/lib/data";
import { Graph } from "./visuals";
import Timeline from "./timeline";
export const dynamic = "force-dynamic";
export default async function Company({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; view?: string; event?: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/.test(id)) notFound();
  const filter = await searchParams;
  const page = Math.max(1, parseInt(filter.page || "1") || 1);
  const path = "companies/" + id;
  const p = await api<Profile>(path).catch((e) => {
    if (String(e).includes("404")) notFound();
    throw e;
  });
  const [rows, edges] = await Promise.all([
    api<List<Entry>>(path + "/evidence?page=" + page + "&size=25"),
    api<List<Edge>>(path + "/graph?size=100"),
  ]);
  let timeline: Entry[] = [];
  if (filter.view === "timeline") {
    const first = await api<List<Entry>>(path + "/timeline?size=100");
    timeline = first.items;
    for (let next = 2; (next - 1) * 100 < first.total; next++) {
      timeline = timeline.concat(
        (await api<List<Entry>>(path + "/timeline?size=100&page=" + next))
          .items,
      );
    }
  }
  return (
    <section className="workspace company">
      <Masthead
        kind={
          filter.view === "graph"
            ? "connections"
            : filter.view === "timeline"
              ? "timeline"
              : filter.view === "evidence"
                ? "evidence"
                : "company"
        }
      >
        <Link prefetch={false} href="/search">
          ← Company directory
        </Link>
        <p className="kicker">
          Company file {p.sector !== "Unclassified" && " · " + p.sector}
        </p>
        <h1 className="name">{p.name}</h1>
        <p className="lead">Published names · {p.aliases.join(" / ")}</p>
      </Masthead>
      <div className="cards">
        {["purchase", "award"].map((k) => (
          <div className="metric" key={k}>
            <small>
              {k === "purchase" ? "Bond purchases" : "Contract awards"}
            </small>
            <strong>{money(p.totals[k]?.paise ?? 0)}</strong>
            <span>
              {p.totals[k]?.count ?? 0}{" "}
              {p.totals[k]?.count === 1 ? "record" : "records"} in this archive
            </span>
          </div>
        ))}
      </div>
      <details className="criteria">
        <summary>Timing assessment</summary>
        {p.signals.length ? (
          p.signals.map((s) => (
            <p key={s.window}>
              {s.window} days · effect {s.effect} · 95% CI {s.ci_low} to{" "}
              {s.ci_high} · q {s.q} · {s.n_purchases} purchases and{" "}
              {s.n_contracts} awards
            </p>
          ))
        ) : (
          <p>
            Insufficient data for a peer-adjusted timing estimate.{" "}
            <Link prefetch={false} href="/methodology">
              Eligibility criteria ↗
            </Link>
          </p>
        )}
      </details>
      <div className="tabs">
        <Link
          prefetch={false}
          href="?view=evidence"
          aria-current={
            !filter.view || filter.view === "evidence" ? "page" : undefined
          }
        >
          Evidence
        </Link>
        <Link
          prefetch={false}
          href="?view=timeline"
          aria-current={filter.view === "timeline" ? "page" : undefined}
        >
          Timeline
        </Link>
        <Link
          prefetch={false}
          href="?view=graph"
          aria-current={filter.view === "graph" ? "page" : undefined}
        >
          Connections
        </Link>
        <a href={"/api/v1/export/company/" + id + ".csv"} download>
          Download CSV ↓
        </a>
      </div>
      {filter.view === "graph" ? (
        <>
          <h2>Documented connections</h2>
          <Graph edges={edges.items} name={p.name} id={id} />
          <ul>
            {edges.items.map((e) => (
              <li key={e.target}>
                {e.kind}: {e.name} · {money(e.paise)}
              </li>
            ))}
          </ul>
        </>
      ) : filter.view === "timeline" ? (
        <>
          <h2>Timeline</h2>
          <Timeline
            entries={timeline}
            companyId={id}
            companyName={p.name}
            initialEvent={filter.event ? Number(filter.event) : undefined}
          />
        </>
      ) : (
        <>
          <h2>Source evidence</h2>
          <div className="jump density">
            <label>
              <input type="checkbox" /> Compact rows
            </label>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Event</th>
                  <th>Value</th>
                  <th>Primary record</th>
                </tr>
              </thead>
              <tbody>
                {rows.items.map((e, i) => (
                  <tr
                    data-type={e.kind}
                    key={i}
                    id={
                      e.kind === "purchase" ? "bond-" + e.source_row : undefined
                    }
                  >
                    <td data-label="Date">{e.date}</td>
                    <td data-label="Event">
                      <b>
                        {e.kind === "award"
                          ? "Contract award"
                          : "Bond purchase"}
                      </b>
                      <small>
                        {e.buyer ||
                          e.redemption?.name ||
                          "Recipient unavailable"}
                      </small>
                      <small>
                        {e.match_method} · similarity {e.match_score.toFixed(2)}
                      </small>
                    </td>
                    <td data-label="Value">{money(e.paise)}</td>
                    <td data-label="Primary record">
                      <a
                        target="_blank"
                        rel="noopener"
                        href={
                          e.kind === "award"
                            ? "/api/v1/sources/release/" + e.source_row
                            : "/api/v1/sources/" +
                              e.source_file +
                              (e.page ? "#page=" + e.page : "")
                        }
                      >
                        Row {e.source_row} ↗
                      </a>
                      <small>{e.source_file}</small>
                      {e.kind === "purchase" && (
                        <SaveEvidence
                          record={{
                            id: "bond:" + e.source_file + ":" + e.source_row,
                            kind: "Bond purchase",
                            title: p.name,
                            date: e.date,
                            paise: e.paise,
                            citation:
                              e.source_file +
                              " · row " +
                              e.source_row +
                              (e.page ? " · page " + e.page : ""),
                            localSource:
                              "/api/v1/sources/" +
                              e.source_file +
                              (e.page ? "#page=" + e.page : ""),
                            sourceUrl:
                              e.source_url + (e.page ? "#page=" + e.page : ""),
                            recordPath:
                              "/company/" +
                              id +
                              "?view=evidence&page=" +
                              page +
                              "#bond-" +
                              e.source_row,
                          }}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            {page > 1 && (
              <Link
                prefetch={false}
                href={
                  "?view=" + (filter.view || "evidence") + "&page=" + (page - 1)
                }
              >
                ← Previous
              </Link>
            )}
            <span>
              Page {page} · {rows.total} records
            </span>
            {page * 25 < rows.total && (
              <Link
                prefetch={false}
                href={
                  "?view=" + (filter.view || "evidence") + "&page=" + (page + 1)
                }
              >
                Next →
              </Link>
            )}
          </div>
        </>
      )}
    </section>
  );
}
