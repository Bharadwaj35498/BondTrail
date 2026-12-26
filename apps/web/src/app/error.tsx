"use client";
import { Masthead } from "@/app/masthead";
export default function ErrorView({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <section className="workspace missing">
      <Masthead kind="missing">
        <h1>Records unavailable</h1>
        <p>
          Check that the local API is running and the source files have been
          loaded.
        </p>
      </Masthead>
      <button onClick={reset}>Try again</button>
    </section>
  );
}
