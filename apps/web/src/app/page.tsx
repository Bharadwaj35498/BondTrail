import Link from "next/link";
import { AccordionApp } from "@/components/card-split-accordian";
import {
  ArrowUpRight,
  Search,
  Building2,
  ChartNoAxesCombined,
  FolderOpen,
} from "lucide-react";
import { Archive } from "./archive";
import s from "./home.module.css";
import { ArrowRight } from "lucide-react";
import { api, List, Organization } from "@/lib/data";
export const dynamic = "force-dynamic";
export default async function Home() {
  const [companies, procurement] = await Promise.all([
    api<List<Organization>>("companies?size=1"),
    api<{ states: Record<string, number>; total: number; buyers: string[] }>(
      "procurement/coverage",
    ),
  ]);
  return (
    <>
      <div className={s.overview}>
        <section className={s.opening} aria-label="Public records search">
          <div>
            <div className={s.label}>India’s public records</div>
            <h1>
              Follow the
              <br />
              <span>records.</span>
            </h1>
            <p>
              Look up electoral bond purchases and public contract awards. Trace
              each record to its original source.
            </p>
            <form action="/search" className={s.search}>
              <Search aria-hidden="true" size={21} />
              <input
                aria-label="Company name"
                name="q"
                placeholder="Company name or alias"
              />
              <button type="submit">
                Search <ArrowRight aria-hidden="true" size={18} />
              </button>
            </form>
            <Link href="/procurement">
              Browse contract awards <ArrowUpRight size={17} />
            </Link>
          </div>
          <Archive />
        </section>
        <section className={s.stats} aria-label="Archive coverage">
          <Link href="/search">
            <strong>{companies.total.toLocaleString("en-IN")}</strong> Company
            profiles
          </Link>
          <Link href="/procurement">
            <strong>{procurement.total.toLocaleString("en-IN")}</strong>{" "}
            Contract awards
          </Link>
          <Link href="/data">
            <strong>{procurement.buyers.length}</strong> Buyer names
          </Link>
          <div>
            Procurement coverage
            <br />
            <b>{Object.keys(procurement.states).length} regions</b>
          </div>
        </section>
      </div>
      <section id="tools" className={"workbench " + s.tools}>
        <div>
          <h2>Research tools</h2>
          <p>
            Checking a lead? Start with a company name or a supplier. Save the
            records you find with notes and source links.
          </p>
          <Link href="/investigations">Open investigations ↗</Link>
        </div>
        <AccordionApp
          items={[
            {
              id: 1,
              title: "Procurement explorer",
              icon: <Building2 aria-hidden="true" />,
              content: (
                <>
                  Compare buyers, inspect suppliers, and export filtered awards.{" "}
                  <Link href="/procurement">Explore procurement →</Link>
                </>
              ),
            },
            {
              id: 2,
              title: "Company directory",
              icon: <Search aria-hidden="true" />,
              content: (
                <>
                  Find organizations by their published names and aliases.{" "}
                  <Link href="/search">Search companies →</Link>
                </>
              ),
            },
            {
              id: 3,
              title: "Timing signals",
              icon: <ChartNoAxesCombined aria-hidden="true" />,
              content: (
                <>
                  Check which companies have enough records for a timing
                  comparison. <Link href="/explore">View timing signals →</Link>
                </>
              ),
            },
            {
              id: 4,
              title: "Source archive",
              icon: <FolderOpen aria-hidden="true" />,
              content: (
                <>
                  Check where the records came from and what each archive
                  covers. <Link href="/data">Browse sources →</Link>
                </>
              ),
            },
          ]}
        />
      </section>
      <section className={s.example}>
        <div>
          <div className={s.label}>Company timeline</div>
          <h2>Two tracks, one company.</h2>
          <p>
            See when Bharti Airtel purchased electoral bonds and when it
            received a contract award. Select an event to check its source.
            Timing alone cannot establish why a contract was awarded.
          </p>
          <Link href="/company/5d7c1033a2b79a1f561ae8fb?view=timeline">
            View Bharti Airtel’s timeline <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className={s.tracks}>
          <details open>
            <summary>Bond purchases</summary>
            <p>
              Check the purchase date, denomination and purchaser name against
              the disclosed record.
            </p>
          </details>
          <details>
            <summary>Contract awards</summary>
            <p>
              Check the award date, contract value, supplier and public buyer in
              the procurement release.
            </p>
          </details>
        </div>
      </section>
    </>
  );
}
