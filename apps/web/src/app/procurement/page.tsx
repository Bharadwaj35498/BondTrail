import { Masthead } from "@/app/masthead";
import SavedSearches from "./saved";
import Link from "next/link";
import { SaveEvidence } from "@/components/save-evidence";
import { api, money } from "@/lib/data";

export const dynamic = "force-dynamic";

type Award = {
  state: string;
  id: number;
  reference: string;
  buyer: string;
  name: string;
  date: string;
  title: string;
  paise: number | null;
  reported_value?: string;
  ocid: string;
  source_file: string;
  source_url: string;
  source_row: number;
  award_index: number;
  company_id?: string;
  source: string;
};
type Summary = {
  unspecified: number;
  total: number;
  paise: number;
  items: Award[];
  months: [string, number][];
  suppliers: { name: string; paise: number | null; count: number }[];
};
type Coverage = {
  states: Record<string, number>;
  trade_only: number;
  total: number;
  from: string;
  to: string;
  buyers: string[];
  source_url: string;
};
type Filters = {
  state?: string;
  q?: string;
  buyer?: string;
  supplier?: string;
  start?: string;
  end?: string;
  sort?: string;
  page?: string;
  award?: string;
  compare?: string;
};

const displayAmount = (row: Award) =>
  row.paise === null
    ? row.reported_value + " (currency unspecified)"
    : money(row.paise);
const totalValue = (s: Summary) =>
  s.total === s.unspecified && s.total > 0 ? "Unavailable" : money(s.paise);
export default async function Procurement({
  searchParams,
}: {
  searchParams: Promise<Filters>;
}) {
  const filters = { ...(await searchParams) };
  const validDate = (d: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    !Number.isNaN(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d &&
    !d.startsWith("0000");
  const invalidDates =
    (filters.start && !validDate(filters.start)) ||
    (filters.end && !validDate(filters.end)) ||
    (filters.start && filters.end && filters.start > filters.end);
  if (invalidDates) {
    delete filters.start;
    delete filters.end;
  }
  if (filters.sort !== "value") delete filters.sort;
  for (const key of ["state", "q", "buyer", "supplier", "compare"] as const)
    if (typeof filters[key] === "string")
      filters[key] = filters[key].slice(
        0,
        key === "state" ? 80 : key === "q" ? 200 : 500,
      );
    else delete filters[key];
  const args = new URLSearchParams();
  for (const key of [
    "state",
    "q",
    "buyer",
    "supplier",
    "start",
    "end",
    "sort",
  ] as const) {
    if (typeof filters[key] === "string" && filters[key])
      args.set(key, filters[key]);
  }
  const page = Math.min(
    1000000,
    Math.max(1, Number.parseInt(filters.page || "1", 10) || 1),
  );
  function href(values: Record<string, string>) {
    const next = new URLSearchParams(args);
    if (filters.compare) next.set("compare", filters.compare);
    for (const [key, value] of Object.entries(values)) next.set(key, value);
    return "/procurement?" + next;
  }
  const comparisonArgs = new URLSearchParams(args);
  if (filters.compare) comparisonArgs.set("buyer", filters.compare);
  const [coverage, awards, comparison] = await Promise.all([
    api<Coverage>("procurement/coverage"),
    api<Summary>("procurement/awards?" + args + "&page=" + page),
    filters.compare && filters.buyer && filters.compare !== filters.buyer
      ? api<Summary>("procurement/awards?" + comparisonArgs)
      : Promise.resolve(null),
  ]);
  const reference = typeof filters.award === "string" ? filters.award : "";
  const selected = /^[a-f0-9]{64}$|^\d{1,16}$/.test(reference)
    ? (awards.items.find(
        (row) => row.reference === reference || String(row.id) === reference,
      ) ??
      (await api<Award>("procurement/awards/" + reference).catch(
        (error: unknown) => {
          if (error instanceof Error && error.message.endsWith("(404)."))
            return null;
          throw error;
        },
      )))
    : null;
  const localSource =
    selected?.source_file === "aoc_details.parquet"
      ? "/api/v1/procurement/awards/" + selected.reference + "/evidence"
      : "/api/v1/sources/release/" + selected?.source_row;
  const peak = Math.max(1, ...awards.months.map(([, count]) => count));
  return (
    <section className="workspace procurement">
      <Masthead kind="procurement">
        <p className="kicker">Public procurement · India</p>
        <h1>Procurement explorer</h1>
        <p className="lead">
          Find awards, compare suppliers within a department, and check the
          original evidence.
        </p>
      </Masthead>
      {invalidDates && (
        <p role="alert">
          Invalid date range. Showing all dates. Set a valid start and end date
          to filter.
        </p>
      )}
      <div className="jump">
        <a href="#filters">Filters</a>
        <a href="#results">Summary</a>
        <a href="#awards">Award evidence ↓</a>
      </div>
      <form
        id="filters"
        className="toolbar procurement-filters"
        action="/procurement"
      >
        <label>
          Search
          <input
            name="q"
            type="search"
            placeholder="Supplier, buyer or award ID"
            defaultValue={filters.q}
          />
        </label>
        <label>
          State or territory
          <select name="state" defaultValue={filters.state || ""}>
            <option value="">All regions</option>
            {Object.keys(coverage.states).map((state) => (
              <option key={state}>{state}</option>
            ))}
          </select>
        </label>
        <label>
          Buyer
          <select
            name="buyer"
            style={{ maxWidth: "100%" }}
            defaultValue={filters.buyer || ""}
          >
            <option value="">All buyers</option>
            {coverage.buyers.map((b) => (
              <option key={b} value={b}>
                {b.replaceAll("||", " › ")}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" name="start" defaultValue={filters.start} />
        </label>
        <label>
          Through
          <input type="date" name="end" defaultValue={filters.end} />
        </label>
        <label>
          Order
          <select name="sort" defaultValue={filters.sort || "date"}>
            <option value="date">Newest</option>
            <option value="value">Highest confirmed INR value</option>
          </select>
        </label>
        {filters.supplier && (
          <input type="hidden" name="supplier" value={filters.supplier} />
        )}
        <label>
          Compare with
          <select
            name="compare"
            style={{ maxWidth: "100%" }}
            defaultValue={filters.compare || ""}
          >
            <option value="">No comparison</option>
            {coverage.buyers.map((buyer) => (
              <option key={buyer} value={buyer}>
                {buyer.replaceAll("||", " › ")}
              </option>
            ))}
          </select>
        </label>
        <button>Apply filters</button>
        <Link href="/procurement">Reset</Link>
      </form>
      <SavedSearches current={"/procurement?" + args} />
      <p>
        {coverage.total.toLocaleString()} indexed awards ({coverage.trade_only}{" "}
        trade-name records without company links) · {coverage.from} to{" "}
        {coverage.to} · <a href="/data">Source archive</a>
      </p>
      {filters.supplier && (
        <p>
          Supplier: <strong>{filters.supplier}</strong> ·{" "}
          <Link href={href({ supplier: "" })}>Clear supplier</Link>
        </p>
      )}
      <div className="cards" id="results">
        <div className="metric">
          <small>Matching awards</small>
          <strong>{awards.total.toLocaleString()}</strong>
        </div>
        <div className="metric">
          <small>Recorded INR award value</small>
          <strong>{totalValue(awards)}</strong>
        </div>
      </div>
      {awards.unspecified > 0 && (
        <p>
          {awards.unspecified.toLocaleString()} awards have no currency label
          and are excluded from INR totals.
        </p>
      )}
      {comparison && (
        <div className="notice">
          <h2>Buyer comparison</h2>
          <p>Both buyers use the selected date, search and supplier filters.</p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Buyer</th>
                  <th>Matching awards</th>
                  <th>Recorded INR value</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td data-label="Buyer">{filters.buyer}</td>
                  <td data-label="Matching awards">{awards.total}</td>
                  <td data-label="Recorded INR value">{totalValue(awards)}</td>
                </tr>
                <tr>
                  <td data-label="Buyer">
                    <Link
                      href={href({
                        buyer: filters.compare!,
                        compare: filters.buyer!,
                      })}
                    >
                      {filters.compare}
                    </Link>
                  </td>
                  <td data-label="Matching awards">{comparison.total}</td>
                  <td data-label="Recorded INR value">
                    {totalValue(comparison)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
      {!!awards.total && (
        <div className="cards">
          <div className="card">
            <h2>Award activity</h2>
            <div className="procurement-months">
              {awards.months.map(([month, count]) => (
                <Link
                  key={month}
                  href={href({
                    start: month + "-01",
                    end:
                      month +
                      "-" +
                      new Date(
                        Date.UTC(
                          Number(month.slice(0, 4)),
                          Number(month.slice(5)),
                          0,
                        ),
                      ).getUTCDate(),
                  })}
                >
                  <span>{month}</span>
                  <meter
                    min={0}
                    max={peak}
                    value={count}
                    aria-label={month + " award count"}
                  />
                  <span>{count}</span>
                </Link>
              ))}
            </div>
          </div>
          <div className="card">
            <h2>
              {awards.total === awards.unspecified
                ? "Top suppliers by award count"
                : "Top suppliers by INR value"}
            </h2>
            <ul className="rows">
              {awards.suppliers.map((s) => (
                <li key={s.name}>
                  <Link href={href({ supplier: s.name })}>
                    <strong>{s.name}</strong>
                    <span>
                      {s.count} awards{" "}
                      {s.paise !== null && <>· {money(s.paise)}</>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <h2 id="awards">Award evidence</h2>
      <a href={"/api/v1/procurement/awards.csv?" + args} download>
        Export filtered awards ↓
      </a>
      {reference && !selected && (
        <p role="status">This award could not be found in the archive.</p>
      )}
      {selected && (
        <aside id="selection" className="notice" aria-label="Selected award">
          <h3>{selected.title}</h3>
          <p>
            {selected.name} · {selected.buyer} · {selected.date} ·{" "}
            {displayAmount(selected)}
          </p>
          <p>
            {selected.ocid} · {selected.source} · source row{" "}
            {selected.source_row}, award {selected.award_index + 1}
          </p>
          <SaveEvidence
            record={{
              id: "award:" + selected.reference,
              kind: "Contract award",
              title: selected.title || selected.ocid,
              date: selected.date,
              paise: selected.paise,
              reportedValue: selected.reported_value,
              citation: `${selected.ocid} · ${selected.source} · source row ${selected.source_row}, award ${selected.award_index + 1}`,
              sourceUrl: selected.source_url,
              localSource: localSource,
              recordPath: "/procurement?award=" + selected.reference,
            }}
          />
          <a href={localSource} target="_blank" rel="noopener">
            Open source ↗
          </a>
          {" · "}
          <Link href={"/procurement?award=" + selected.reference}>
            Permanent award link
          </Link>
          {selected.company_id && (
            <>
              {" "}
              ·{" "}
              <Link href={"/company/" + selected.company_id}>
                BondTrail company profile
              </Link>
            </>
          )}
          {" · "}
          <Link href={href({ page: String(page) }) + "#awards"}>
            Close details
          </Link>
        </aside>
      )}
      {!awards.total ? (
        <p>No awards match these filters.</p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Award and buyer</th>
                <th>Supplier</th>
                <th>Reported value</th>
              </tr>
            </thead>
            <tbody>
              {awards.items.map((r) => (
                <tr key={r.id} data-active={selected?.id === r.id}>
                  <td data-label="Date">{r.date}</td>
                  <td data-label="Award and buyer">
                    <Link
                      href={
                        href({ page: String(page), award: r.reference }) +
                        "#selection"
                      }
                    >
                      {r.title || r.ocid}
                    </Link>
                    <small>
                      {r.state} · {r.buyer.replaceAll("||", " › ")}
                    </small>
                  </td>
                  <td data-label="Supplier">
                    <Link href={href({ supplier: r.name })}>{r.name}</Link>
                  </td>
                  <td data-label="Reported value">{displayAmount(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav className="pager" aria-label="Award pages">
        {page > 1 && (
          <Link href={href({ page: String(page - 1) }) + "#awards"}>
            Previous
          </Link>
        )}
        <span>Page {page}</span>
        {page * 25 < awards.total && (
          <Link href={href({ page: String(page + 1) }) + "#awards"}>Next</Link>
        )}
      </nav>
    </section>
  );
}
