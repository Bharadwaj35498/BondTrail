import { Masthead } from "@/app/masthead";
import Link from "next/link";
export default function About() {
  return (
    <section className="workspace about">
      <Masthead kind="about">
        <p className="kicker">About the project</p>
        <h1>BondTrail</h1>
        <p className="lead">
          A local public-records workbench for journalists, researchers and
          civic technologists studying electoral bonds and procurement in India.
        </p>
      </Masthead>
      <div className="reading">
        <aside>
          <strong>On this page</strong>
          <a href="#topic-0">Use the evidence</a>
          <a href="#topic-1">Corrections</a>
          <a href="/search">Find a company ↗</a>
        </aside>
        <div className="prose">
          <h2 id="topic-0">Use the evidence</h2>
          <p>
            Each company file brings together names, dates and values from
            public disclosures. The app preserves the original organization
            name, page or release line, and source link so a reader can check a
            match.
          </p>
          <h2 id="topic-1">Corrections</h2>
          <details className="notice">
            <summary>Prepare a correction</summary>
            <p>
              Open the company timeline, select the disputed event and save it
              to an investigation. Add a note explaining the mismatch and export
              the folder as a CSV.
            </p>
            <a href="/investigations">Open investigation folders ↗</a>
          </details>
          <p>
            To report a possible mismatch to the person operating this local
            installation, include the company name, source filename, source row
            and the supporting record. The evidence CSV contains the identifiers
            needed to reproduce the issue.
          </p>
          <Link prefetch={false} href="/methodology">
            Read the methodology →
          </Link>
        </div>
      </div>
    </section>
  );
}
