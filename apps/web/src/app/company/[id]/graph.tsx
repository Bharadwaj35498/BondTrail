"use client";
import { useRef, useEffect, useState } from "react";
import type { Edge } from "@/lib/data";
export default function Graph({
  edges,
  name,
  id,
}: {
  edges: Edge[];
  name: string;
  id: string;
}) {
  const [focus, setFocus] = useState("");
  const fit = useRef(() => {});
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let stop = false;
    let clean = () => {};
    import("cytoscape").then(({ default: cytoscape }) => {
      if (stop || !ref.current) return;
      const cy = cytoscape({
        container: ref.current,
        elements: [
          { data: { id, label: name } },
          ...edges.flatMap((e) => [
            { data: { id: e.target, label: e.name } },
            { data: { source: id, target: e.target } },
          ]),
        ],
        style: [
          {
            selector: "node",
            style: {
              "background-color": "#2b1a1a",
              label: "data(label)",
              "font-size": 9,
              "text-wrap": "wrap",
              "text-max-width": "100px",
            },
          },
          { selector: "edge", style: { "line-color": "#fdb6b7", width: 2 } },
        ],
        layout: { name: "circle", padding: 55 },
      });
      fit.current = () => {
        cy.fit(undefined, 55);
        cy.elements().unselect();
        setFocus("");
      };
      cy.on("tap", "node", (event) => setFocus(event.target.id()));
      const resize = new ResizeObserver(() => {
        cy.resize();
        cy.fit(undefined, 42);
      });
      resize.observe(ref.current);
      clean = () => {
        resize.disconnect();
        cy.destroy();
      };
    });
    return () => {
      stop = true;
      clean();
    };
  }, [edges, name, id]);
  return edges.length ? (
    <>
      <div className="jump">
        <button onClick={() => fit.current()}>Fit graph</button>
        <span aria-live="polite">
          {edges.find((e) => e.target === focus)?.name ||
            (focus ? name : "Select a node to inspect its name")}
        </span>
      </div>
      <div ref={ref} className="graph" aria-label="Connections listed below" />
    </>
  ) : (
    <p>No documented connections.</p>
  );
}
