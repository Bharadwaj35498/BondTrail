import { Masthead } from "@/app/masthead";
import { api } from "@/lib/data";
export const dynamic = "force-dynamic";
export default async function Data() {
  const coverage = await api<{
    states: Record<string, number>;
    total: number;
    trade_only: number;
  }>("procurement/coverage");
  return (
    <section className="workspace sources">
      <Masthead kind="sources">
        <p className="kicker">Provenance</p>
        <h1>Source archive</h1>
        <p className="lead">
          The local snapshot uses two Election Commission of India disclosures
          and published state procurement archives. Open the verified local PDFs
          or download the compressed award file.
        </p>
      </Masthead>
      <div className="reading">
        <aside>
          <strong>On this page</strong>
          <a href="#topic-0">Electoral bonds</a>
          <a href="#topic-1">Himachal Pradesh procurement</a>
          <a href="/search">Find a company ↗</a>
        </aside>
        <div className="prose">
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Original file</th>
                  <th>Rows inspected</th>
                  <th>Rows retained</th>
                  <th>Share kept</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["purchases.pdf", "18,871", "11,900"],
                  ["redemptions.pdf", "20,421", "20,421"],
                  [
                    "himachal.jsonl.gz",
                    "4,211 awards",
                    String(coverage.states["Himachal Pradesh"] ?? 0),
                  ],
                ].map(([f, n, r]) => (
                  <tr key={f}>
                    <td data-label="Original file">
                      <a
                        href={"/api/v1/sources/" + f}
                        target="_blank"
                        rel="noopener"
                      >
                        {f} {f.endsWith(".gz") ? "↓" : "↗"}
                      </a>
                    </td>
                    <td data-label="Rows inspected">{n}</td>
                    <td data-label="Rows retained">{r}</td>
                    <td data-label="Share kept">
                      <meter
                        min="0"
                        max={parseInt(n.replace(",", ""))}
                        value={parseInt(r.replace(",", ""))}
                        aria-label={f + " rows kept"}
                      />{" "}
                      {Math.round(
                        (parseInt(r.replace(",", "")) * 100) /
                          parseInt(n.replace(",", "")),
                      )}
                      %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h2 id="topic-0">Electoral bonds</h2>
          <p>
            The March 21, 2024 SBI disclosures include bond prefixes and
            numbers. Linked redemptions require both identifier components and a
            matching denomination. Purchase records retain the source serial and
            PDF page.{" "}
            <a href="https://www.eci.gov.in/disclosure-of-electoral-bonds">
              ECI disclosure index ↗
            </a>
          </p>
          <h2>Multi-state procurement</h2>
          <p>
            {coverage.total - (coverage.states["Himachal Pradesh"] ?? 0)}{" "}
            additional awards come from{" "}
            <a href="https://huggingface.co/datasets/shreyamm/project-diaphanum">
              Project Diaphanum (R1, CC BY 4.0)
            </a>
            . BondTrail compares published award listings with detail records
            from the same archive. This sample excludes inferred awards and does
            not establish company identities. Open an award in Procurement for
            the source fields.
          </p>
          <h2 id="topic-1">Himachal Pradesh procurement</h2>
          <p>
            CivicDataLab compiled state tender and award records under the
            Creative Commons Attribution 4.0 licence. The parser uses the award
            date in the original release, retains positive INR values with
            identifiable organization suppliers, and records the source release
            line and award index. Of the{" "}
            {coverage.states["Himachal Pradesh"] ?? 0} retained awards,{" "}
            {coverage.trade_only} use trade names and appear only in
            Procurement.{" "}
            <a href="https://data.open-contracting.org/en/publication/77">
              Open Contracting Partnership registry ↗
            </a>{" "}
            ·{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">
              CC BY 4.0 ↗
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
