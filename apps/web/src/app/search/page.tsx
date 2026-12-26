import { Masthead } from "@/app/masthead";
import Directory from "./search";
import { Suspense } from "react";
export default function Page() {
  return (
    <section className="workspace directory">
      <Masthead kind="directory">
        <p className="kicker">Investigation</p>
        <h1>Company directory</h1>
        <p className="lead">
          Search the organization names recorded in the source files.
        </p>
      </Masthead>
      <Suspense fallback={<p>Loading directory…</p>}>
        <Directory />
      </Suspense>
    </section>
  );
}
