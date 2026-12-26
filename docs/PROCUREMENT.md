# Procurement evidence

## Two sources, separate scopes

The Himachal Pradesh parser checks 4,211 awards in CivicDataLab's OCDS archive. The profile pipeline retains 241 organization awards. Procurement adds 256 eligible trade names without assigning corporate identities. Source lines are one-based and award indices are zero-based.

The multi-state index comes from [Project Diaphanum R1](https://huggingface.co/datasets/shreyamm/project-diaphanum/tree/8d3d7641608d2790cac7b1e48ca363ed23e7c851/ours). The downloader resumes interrupted files and checks both complete SHA-256 digests against the [pinned release](../tools/fetch_diaphanum.py). Each Parquet file contains 3,850,760 rows. Only published award files are used.

## Selection

1. Join the listing and detail files by internal ID. Require a state portal with an HTTPS government host, a matching tender ID or ID component, and identical title and reference fields.
2. Require a named buyer, a selected bidder with a supported corporate suffix, a positive numeric amount and an award date no later than the scrape date. Exclude Himachal Pradesh to avoid overlap.
3. Exclude repeated eligible tender IDs within a region. Sort by descending award date and internal ID. Keep up to 250 per source region. This limits large portals and biases the sample toward recent records.
4. Write only selected fields to a local JSON Lines index. Preserve the original amount text. The source supplies no reliable currency for these rows. Both currency and paise are null. The API checks the resulting index digest before serving it.

The two files represent different parts of the same publication. Their agreement checks record identity. It does not independently confirm the bidder, amount or contract performance. A portal URL may open a search screen. Use the tender ID there and request the award notice for independent confirmation.

## API examples

| Request under `/api/v1/procurement` | Result |
| --- | --- |
| `GET /coverage` | Available region counts, dates and buyer names |
| `GET /awards?state=Kerala&sort=date&page=1` | 25 records per page plus totals over the full selection |
| `GET /awards.csv?state=Kerala` | Matching records and citation fields |
| `GET /awards/{reference}/evidence` | Diaphanum extract with one-based listing and detail row numbers and snapshot revision |

For Himachal Pradesh use `/api/v1/sources/release/{line}`. Prefer the stable reference over the numeric row ID for bookmarks. The shared API field `ocid` contains the portal tender ID for Diaphanum records. This is a local compatibility field and does not assign an official OCDS identifier.

To reproduce the index, run the two Diaphanum commands in the [setup guide](../README.md). A missing index leaves Himachal Pradesh available. A checksum mismatch returns HTTP 503. Restore the pinned files and rebuild the index before retrying.
