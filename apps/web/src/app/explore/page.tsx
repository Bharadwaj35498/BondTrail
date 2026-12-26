import { Masthead } from "@/app/masthead";
import Link from "next/link";
import { api, List, Signal } from "@/lib/data";
export const dynamic = "force-dynamic";
export default async function Explore({
  searchParams,
}: {
  searchParams: Promise<{ window?: string; min_n?: string }>;
}) {
  const filters = await searchParams;
  const window = ["90", "180", "365"].includes(filters.window || "")
    ? filters.window!
    : "180";
  const n = Math.max(2, parseInt(filters.min_n || "2") || 2);
  const data = await api<List<Signal>>(
    "signals/top?window=" + window + "&min_n=" + n,
  );
  return (
    <section className="workspace signals">
      <Masthead kind="signals">
        <p className="kicker">Statistical analysis</p>
        <h1>Timing signals</h1>
        <p className="lead">
          Compare post-purchase awards with the company’s own history and five
          comparable suppliers.
        </p>
      </Masthead>
      <form className="toolbar">
        <fieldset>
          <legend>Observation window</legend>
          <div className="windows">
            {[90, 180, 365].map((days) => (
              <label key={days}>
                <input
                  type="radio"
                  defaultChecked={window === String(days)}
                  name="window"
                  value={days}
                />
                <span>{days} days</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          Minimum purchases{" "}
          <input type="number" name="min_n" min="2" defaultValue={n} />
        </label>
        <button>Apply filters</button>
      </form>
      {data.total ? (
        data.items.map((s) => (
          <article key={s.company_id}>
            <Link prefetch={false} href={"/company/" + s.company_id}>
              {s.name}
            </Link>
            <p>
              Effect {s.effect.toFixed(3)} · 95% CI {s.ci_low.toFixed(3)} to{" "}
              {s.ci_high.toFixed(3)} · q {s.q.toFixed(3)} · {s.n_contracts}{" "}
              awards, {s.n_purchases} purchases
            </p>
          </article>
        ))
      ) : (
        <div className="notice">
          <h2>No eligible comparisons</h2>
          <p>
            The available records do not support a timing estimate for this
            selection. The analysis requires enough purchases, awards and
            comparable suppliers with overlapping observation periods.
          </p>
          <details className="criteria">
            <summary>What makes a company eligible?</summary>
            <ul>
              <li>At least {n} purchases and three awards</li>
              <li>Purchases within the observed award history</li>
              <li>Five comparable suppliers with overlapping histories</li>
            </ul>
          </details>
          <Link prefetch={false} href="/methodology#topic-2">
            Read the eligibility criteria →
          </Link>
        </div>
      )}
    </section>
  );
}
