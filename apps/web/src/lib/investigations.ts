export type EvidenceRecord = {
  id: string;
  kind: "Contract award" | "Bond purchase";
  title: string;
  date: string;
  paise: number | null;
  reportedValue?: string;
  citation: string;
  sourceUrl: string;
  localSource?: string;
  recordPath: string;
};

export type Investigation = {
  id: string;
  name: string;
  notes: string;
  records: (EvidenceRecord & { notes: string })[];
};

const key = "bondtrail.investigations.v1";

export function readFolders(): Investigation[] {
  const saved = window.localStorage.getItem(key);
  return saved ? JSON.parse(saved) : [];
}

export function updateFolders(
  change: (folders: Investigation[]) => Investigation[],
): Investigation[] {
  const folders = change(readFolders());
  window.localStorage.setItem(key, JSON.stringify(folders));
  return folders;
}

export function exportFolder(folder: Investigation) {
  const headings = [
    "Investigation",
    "Folder notes",
    "Type",
    "Record",
    "Date",
    "Amount (INR)",
    "Amount (currency unspecified)",
    "Citation",
    "Original source URL",
    "Verified local copy",
    "BondTrail URL",
    "Record notes",
  ];
  const rows = folder.records.map((record) => [
    folder.name,
    folder.notes,
    record.kind,
    record.title,
    record.date,
    record.paise === null ? "" : (record.paise / 100).toFixed(2),
    record.reportedValue ?? "",
    record.citation,
    record.sourceUrl,
    record.localSource
      ? new URL(record.localSource, window.location.origin).href
      : "",
    new URL(record.recordPath, window.location.origin).href,
    record.notes,
  ]);
  const cell = (value: string) => {
    const safe = /^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const csv = [headings, ...rows]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download =
    (folder.name.replace(/[^\p{L}\p{N} _-]/gu, "_") || "investigation") +
    ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
