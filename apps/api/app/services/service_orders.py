"""Read a service-order (OS) spreadsheet and point out what needs attention.

The module only counts and compares what is written in the file. It does not find
the cause of a failure, and nothing is stored: everything happens in memory.
"""

from __future__ import annotations

from collections import defaultdict
import csv
from dataclasses import dataclass, field
from datetime import date, datetime
import io
import re
from typing import Any
import unicodedata
import zipfile

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

MAX_ROWS = 5_000
MAX_COLUMNS = 100
MAX_UNCOMPRESSED_BYTES = 60 * 1024 * 1024
HEADER_SEARCH_ROWS = 15

# Accepted header names, already normalized. Earlier names win.
COLUMNS: dict[str, tuple[str, ...]] = {
    "os": (
        "os", "o s", "numero da os", "numero os", "n os", "no os", "n da os",
        "no da os", "ordem de servico", "chamado", "ticket",
    ),
    "data": (
        "data", "data do servico", "data do atendimento", "data da os",
        "data de abertura", "abertura",
    ),
    "modelo": ("modelo", "equipamento", "produto"),
    "serie": (
        "serie", "numero de serie", "n de serie", "no de serie", "n serie",
        "no serie", "ns", "sn", "serial",
    ),
    "tecnico": (
        "tecnico", "tecnico responsavel", "responsavel", "executante", "prestador",
    ),
    "defeito": (
        "defeito", "defeito relatado", "problema", "problema relatado", "sintoma",
        "falha",
    ),
    "codigo": ("codigo de erro", "cod erro", "erro", "codigo"),
    "servico": (
        "servico", "servico executado", "descricao do servico", "solucao",
    ),
    "teste": (
        "teste", "teste final", "resultado do teste", "resultado dos testes",
        "testes", "ensaio",
    ),
}
# Minimum content of a technical-assistance record: RDC 665/2022, art. 129.
MINIMUM_FIELDS = {
    "modelo": "produto",
    "serie": "número de controle",
    "data": "data",
    "tecnico": "quem executou",
    "servico": "serviço executado",
    "teste": "resultado dos testes",
}
COLUMN_LABELS = {
    **MINIMUM_FIELDS,
    "defeito": "defeito relatado",
    "codigo": "código de erro",
}
ALERT_WORDS = (
    "queimadura", "choque", "lesao", "ferimento", "obito", "morte", "fumaca",
    "incendio", "paciente", "queda do equipamento",
)
EMPTY_VALUES = {"", "n a", "na", "nan", "nat", "null", "nao informado"}


class SpreadsheetError(ValueError):
    """The file cannot be analyzed. The message is safe to show to the user."""


@dataclass
class ServiceOrder:
    line: int
    number: str
    day: date | None
    values: dict[str, str]

    def get(self, name: str) -> str:
        return self.values.get(name, "")

    @property
    def failure_key(self) -> str:
        return identifier(self.get("codigo")) or meaningful(self.get("defeito"))

    @property
    def failure_text(self) -> str:
        code = self.get("codigo")
        return code if meaningful(code) else self.get("defeito")


@dataclass
class Analysis:
    window_days: int
    orders: int
    first_day: date | None
    last_day: date | None
    missing_columns: list[str]
    invalid_dates: int
    incomplete: list[dict[str, Any]] = field(default_factory=list)
    repeated_failures: list[dict[str, Any]] = field(default_factory=list)
    returns: list[dict[str, Any]] = field(default_factory=list)
    needs_review: list[dict[str, Any]] = field(default_factory=list)
    duplicates: list[dict[str, Any]] = field(default_factory=list)


def normalize(value: Any) -> str:
    """Lowercase, strip accents and punctuation, collapse spaces."""
    text = unicodedata.normalize("NFKD", str(value or ""))
    text = text.encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def meaningful(value: Any) -> str:
    """Normalized text, or an empty string for blanks such as "N/A"."""
    text = normalize(value)
    return "" if text in EMPTY_VALUES else text


def identifier(value: Any) -> str:
    """Compare codes, models and serials without separators: "E-10" equals "E10"."""
    return meaningful(value).replace(" ", "")


def _to_text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def parse_day(value: Any) -> date | None:
    """Read an Excel date, an ISO date or a Brazilian day/month/year date."""
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = _to_text(value)
    iso = re.match(r"(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)", text)
    brazilian = re.match(r"(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)", text)
    try:
        if iso:
            return date(*(int(part) for part in iso.groups()))
        if brazilian:
            day, month, year = (int(part) for part in brazilian.groups())
            return date(year + 2000 if year < 100 else year, month, day)
    except ValueError:
        return None
    return None


def _match_columns(row: list[Any]) -> dict[str, int]:
    headers = [normalize(cell) for cell in row]
    found: dict[str, int] = {}
    for name, options in COLUMNS.items():
        for option in options:
            index = next(
                (
                    i
                    for i, header in enumerate(headers)
                    if header == option and i not in found.values()
                ),
                None,
            )
            if index is not None:
                found[name] = index
                break
    return found


def _csv_rows(body: bytes) -> list[list[Any]]:
    try:
        text = body.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = body.decode("cp1252", errors="replace")
    if "\x00" in text:
        raise SpreadsheetError("O arquivo CSV não pôde ser lido. Exporte de novo em CSV ou .xlsx.")
    # The separator is the one that lets a header row be recognized.
    candidates = []
    for delimiter in (";", ",", "\t"):
        rows: list[list[Any]] = []
        try:
            for row in csv.reader(io.StringIO(text, newline=""), delimiter=delimiter):
                rows.append(row[:MAX_COLUMNS])
                if len(rows) > MAX_ROWS + HEADER_SEARCH_ROWS:
                    break
        except csv.Error:
            continue
        best = max((len(_match_columns(r)) for r in rows[:HEADER_SEARCH_ROWS]), default=0)
        candidates.append((best, rows))
    if not candidates:
        raise SpreadsheetError("O arquivo CSV não pôde ser lido. Exporte de novo em CSV ou .xlsx.")
    return max(candidates, key=lambda item: item[0])[1]


def _xlsx_sheets(body: bytes):
    try:
        with zipfile.ZipFile(io.BytesIO(body)) as archive:
            if sum(item.file_size for item in archive.infolist()) > MAX_UNCOMPRESSED_BYTES:
                raise SpreadsheetError("A planilha é grande demais para ser lida aqui.")
        workbook = load_workbook(io.BytesIO(body), read_only=True, data_only=True)
    except SpreadsheetError:
        raise
    except Exception as exc:  # openpyxl raises many types for damaged files
        raise SpreadsheetError("A planilha está danificada ou protegida por senha.") from exc
    try:
        for sheet in workbook.worksheets:
            rows = []
            try:
                for row in sheet.iter_rows(max_col=MAX_COLUMNS, values_only=True):
                    rows.append(list(row))
                    if len(rows) > MAX_ROWS + HEADER_SEARCH_ROWS:
                        break
            except Exception as exc:
                raise SpreadsheetError("A planilha está danificada ou protegida por senha.") from exc
            yield rows
    finally:
        workbook.close()


def read_orders(filename: str, body: bytes) -> tuple[list[ServiceOrder], list[str], int]:
    """Return the orders, the columns that were not found and the unreadable dates."""
    extension = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if extension == "xlsx":
        sheets = _xlsx_sheets(body)
    elif extension == "csv":
        sheets = iter([_csv_rows(body)])
    else:
        raise SpreadsheetError("Envie um arquivo .xlsx ou .csv.")

    for rows in sheets:
        for position, row in enumerate(rows[:HEADER_SEARCH_ROWS]):
            columns = _match_columns(row)
            if "os" in columns and "data" in columns:
                return _build_orders(rows, position, columns)
    raise SpreadsheetError(
        "Não encontrei as colunas de número da OS e data. "
        "Use os títulos \"OS\" e \"Data\" na primeira linha da tabela."
    )


def _build_orders(rows, position, columns):
    orders: list[ServiceOrder] = []
    invalid_dates = 0
    for line, row in enumerate(rows[position + 1 :], start=position + 2):
        raw = {name: row[i] if i < len(row) else None for name, i in columns.items()}
        if not normalize(_to_text(raw["os"])) and not normalize(_to_text(raw["data"])):
            continue
        day = parse_day(raw["data"])
        if day is None and meaningful(_to_text(raw["data"])):
            invalid_dates += 1
        orders.append(
            ServiceOrder(
                line=line,
                number=_to_text(raw["os"]),
                day=day,
                values={k: _to_text(v) for k, v in raw.items() if k not in ("os", "data")},
            )
        )
        if len(orders) > MAX_ROWS:
            raise SpreadsheetError(
                f"A planilha passa de {MAX_ROWS} OS. Divida por período e envie em partes."
            )
    if not orders:
        raise SpreadsheetError("A planilha não tem nenhuma OS preenchida.")
    missing = [COLUMN_LABELS[name] for name in COLUMNS if name not in columns]
    return orders, missing, invalid_dates


def analyze_orders(filename: str, body: bytes, window_days: int = 90) -> Analysis:
    """Analyze one exported spreadsheet."""
    everything, missing_columns, invalid_dates = read_orders(filename, body)

    by_number: dict[str, list[ServiceOrder]] = defaultdict(list)
    orders: list[ServiceOrder] = []
    for order in everything:
        key = normalize(order.number)
        if key:
            by_number[key].append(order)
        if not key or len(by_number[key]) == 1:
            orders.append(order)

    days = [order.day for order in orders if order.day]
    result = Analysis(
        window_days=window_days,
        orders=len(orders),
        first_day=min(days, default=None),
        last_day=max(days, default=None),
        missing_columns=missing_columns,
        invalid_dates=invalid_dates,
    )
    result.duplicates = [
        {"order": group[0].number, "lines": [item.line for item in group]}
        for group in by_number.values()
        if len(group) > 1
    ]

    failures: dict[tuple[str, str], list[ServiceOrder]] = defaultdict(list)
    same_device: dict[tuple[str, str, str], list[ServiceOrder]] = defaultdict(list)
    for order in orders:
        missing = [
            label
            for name, label in MINIMUM_FIELDS.items()
            if (order.day is None if name == "data" else not meaningful(order.get(name)))
        ]
        if missing:
            result.incomplete.append(
                {"order": order.number, "line": order.line, "missing": missing}
            )

        text = f" {normalize(order.get('defeito'))} {normalize(order.get('servico'))} "
        words = [word for word in ALERT_WORDS if f" {word}" in text]
        if words:
            result.needs_review.append(
                {
                    "order": order.number,
                    "line": order.line,
                    "model": order.get("modelo"),
                    "words": words,
                }
            )

        model = identifier(order.get("modelo"))
        serial = identifier(order.get("serie"))
        if model and order.failure_key:
            failures[(model, order.failure_key)].append(order)
            if serial and order.day:
                same_device[(model, serial, order.failure_key)].append(order)

    for group in failures.values():
        if len(group) > 1:
            serials = {identifier(o.get("serie")) for o in group} - {""}
            result.repeated_failures.append(
                {
                    "model": group[0].get("modelo"),
                    "failure": group[0].failure_text,
                    "count": len(group),
                    "devices": len(serials),
                    "orders": [o.number for o in group],
                }
            )
    result.repeated_failures.sort(key=lambda item: -item["count"])

    for group in same_device.values():
        group.sort(key=lambda o: o.day)
        for first, second in zip(group, group[1:]):
            interval = (second.day - first.day).days
            if interval <= window_days:
                result.returns.append(
                    {
                        "model": second.get("modelo"),
                        "serial": second.get("serie"),
                        "failure": second.failure_text,
                        "first_order": first.number,
                        "return_order": second.number,
                        "days": interval,
                    }
                )
    result.returns.sort(key=lambda item: item["days"])
    return result


def build_workbook(analysis: Analysis) -> bytes:
    """Write the complete result as an .xlsx file."""
    period = "sem data"
    if analysis.first_day and analysis.last_day:
        period = f"{analysis.first_day:%d/%m/%Y} a {analysis.last_day:%d/%m/%Y}"
    sheets: list[tuple[str, list[str], list[list[Any]]]] = [
        (
            "Resumo",
            ["Item", "Resultado"],
            [
                ["OS analisadas", analysis.orders],
                ["Período", period],
                ["OS sem algum campo mínimo", len(analysis.incomplete)],
                ["Falhas que se repetem no mesmo modelo", len(analysis.repeated_failures)],
                [
                    f"Retornos pelo mesmo defeito em até {analysis.window_days} dias",
                    len(analysis.returns),
                ],
                ["OS para o responsável técnico avaliar", len(analysis.needs_review)],
                ["Números de OS repetidos", len(analysis.duplicates)],
                ["Datas que não puderam ser lidas", analysis.invalid_dates],
                [
                    "Colunas que não vieram na planilha",
                    ", ".join(analysis.missing_columns) or "nenhuma",
                ],
                [
                    "Observação",
                    "Resultado automático. Não indica causa de falha e precisa da revisão "
                    "do responsável técnico.",
                ],
            ],
        ),
        (
            "OS incompletas",
            ["OS", "Linha na planilha", "Falta"],
            [[i["order"], i["line"], ", ".join(i["missing"])] for i in analysis.incomplete],
        ),
        (
            "Falhas repetidas",
            ["Modelo", "Código ou defeito", "Quantidade de OS", "Equipamentos diferentes", "OS"],
            [
                [i["model"], i["failure"], i["count"], i["devices"], ", ".join(i["orders"])]
                for i in analysis.repeated_failures
            ],
        ),
        (
            "Retornos",
            [
                "Modelo", "Número de série", "Código ou defeito", "Primeira OS",
                "OS do retorno", "Dias entre as duas",
            ],
            [
                [
                    i["model"], i["serial"], i["failure"], i["first_order"],
                    i["return_order"], i["days"],
                ]
                for i in analysis.returns
            ],
        ),
        (
            "Para avaliar",
            ["OS", "Linha na planilha", "Modelo", "Palavra encontrada"],
            [
                [i["order"], i["line"], i["model"], ", ".join(i["words"])]
                for i in analysis.needs_review
            ],
        ),
        (
            "OS duplicadas",
            ["OS", "Linhas na planilha"],
            [[i["order"], ", ".join(map(str, i["lines"]))] for i in analysis.duplicates],
        ),
    ]

    workbook = Workbook()
    workbook.remove(workbook.active)
    for title, headers, rows in sheets:
        sheet = workbook.create_sheet(title)
        for row_number, row in enumerate([headers, *rows], start=1):
            for column, value in enumerate(row, start=1):
                cell = sheet.cell(row=row_number, column=column)
                if isinstance(value, str):
                    # Control characters are invalid in .xlsx; text stays text, so a
                    # value such as "=1+1" from the client's file never becomes a formula.
                    cell.value = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", value)[:32_000]
                    cell.data_type = "s"
                else:
                    cell.value = value
                cell.alignment = Alignment(wrap_text=True, vertical="top", horizontal="left")
                if row_number == 1:
                    cell.font = Font(bold=True, color="FFFFFF")
                    cell.fill = PatternFill("solid", fgColor="071A3D")
        sheet.freeze_panes = "A2"
        for column in range(1, len(headers) + 1):
            longest = max(len(str(row[column - 1])) for row in [headers, *rows])
            sheet.column_dimensions[get_column_letter(column)].width = min(60, longest + 3)
    output = io.BytesIO()
    workbook.save(output)
    return output.getvalue()
