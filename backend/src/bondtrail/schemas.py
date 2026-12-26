"""Public response models for the read-only API."""

from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict

T = TypeVar("T")


class PageResult(BaseModel, Generic[T]):
    items: list[T]
    page: int
    total: int


class Organization(BaseModel):
    id: str
    name: str
    sector: str


class Aggregate(BaseModel):
    count: int
    paise: int


class Signal(BaseModel):
    window: int
    observed_paise: int
    effect: float
    ci_low: float
    ci_high: float
    p: float
    q: float
    n_purchases: int
    n_contracts: int
    peers: list[str]


class RankedSignal(Signal):
    name: str
    company_id: str


class Profile(Organization):
    aliases: list[str]
    totals: dict[str, Aggregate]
    signals: list[Signal]
    concentration_hhi: float | None


class SourceRecord(BaseModel):
    model_config = ConfigDict(extra="allow")
    kind: str
    name: str
    date: str
    paise: int
    source_file: str
    source_row: int


class Evidence(SourceRecord):
    match_id: int
    source_url: str
    match_score: float = 1.0
    match_method: str = "normalized name"
    page: int | None = None
    buyer: str | None = None
    redemption: SourceRecord | None = None


class Edge(BaseModel):
    source: str
    target: str
    name: str
    kind: str
    paise: int


class Graph(PageResult[Edge]):
    company: str


class Match(BaseModel):
    company_id: str
    raw_name: str
    method: str
    similarity: float
    source_file: str
    source_row: int
    source_url: str


class Method(BaseModel):
    scope: str
    windows_days: list[int]
    permutations: int
    minimum_purchases: int
    minimum_contracts: int
    required_peers: int
    sources: dict[str, str]
    interpretation: str
