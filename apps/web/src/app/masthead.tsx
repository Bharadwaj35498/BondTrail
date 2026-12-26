import ToolScene from "./tool-scene";
import type { ReactNode } from "react";
import {
  Library,
  Landmark,
  Folders,
  ChartSpline,
  Files,
  BookOpen,
  Layers3,
  Building2,
  FileQuestion,
} from "lucide-react";

const marks = {
  directory: Library,
  procurement: Landmark,
  investigations: Folders,
  signals: ChartSpline,
  sources: Files,
  methodology: BookOpen,
  about: Layers3,
  company: Building2,
  timeline: ChartSpline,
  connections: Layers3,
  evidence: Files,
  missing: FileQuestion,
};
export function Masthead({
  kind,
  children,
}: {
  kind: keyof typeof marks;
  children: ReactNode;
}) {
  const Mark = marks[kind];
  const offset = Object.keys(marks).indexOf(kind) * 7;
  return (
    <div className="masthead">
      <div className="intro">{children}</div>
      <div className="engraving">
        <ToolScene key={kind} kind={kind} />
        <svg
          aria-hidden="true"
          viewBox="0 0 430 220"
          fill="none"
          preserveAspectRatio="none"
        >
          {Array.from({ length: 38 }, (_, i) => (
            <path
              key={i}
              d={`M0 ${145 + i * 1.6} C110 ${260 - offset - i * 4} 265 ${-94 + offset + i * 7} 430 ${70 + i * 3}`}
              stroke="currentColor"
              strokeWidth=".85"
            />
          ))}
        </svg>
        <div className="stamp">
          <Mark strokeWidth={1.2} />
        </div>
      </div>
    </div>
  );
}
