
import csv

from datetime import datetime, time, timedelta
from decimal import Decimal
from io import BytesIO, StringIO

from django.http import HttpResponse
from django.utils import timezone

from openpyxl import Workbook
from openpyxl.styles import (
    Font,
    PatternFill,
    Alignment,
    Border,
    Side,
)

from openpyxl.utils import get_column_letter

from rest_framework.exceptions import ValidationError

from bookings.models import Booking

from .analytics_services import (
    BISHKEK_TZ,
    get_business_analytics,
)


MAX_BOOKING_ROWS = 10000


STATUS_LABELS = {

    "confirmed": "Подтверждено",

    "in_progress": "В процессе",

    "completed": "Завершено",

    "cancelled": "Отменено",

    "no_show": "Неявка",

}


REPORT_NAMES = {

    "summary": "Общая статистика",

    "daily": "Динамика",

    "barbers": "Мастера",

    "services": "Услуги",

    "bookings": "Бронирования",

}


def safe_text(value):

    if isinstance(value, str):

        if value.lstrip().startswith(
            ("=", "+", "-", "@")
        ):

            return "'" + value

        if value.startswith(
            ("\t", "\r", "\n")
        ):

            return "'" + value

    return value


def money(value):

    return Decimal(str(value or 0))


def format_datetime(value):

    if not value:

        return ""

    return timezone.localtime(

        value,

        BISHKEK_TZ

    ).strftime("%d.%m.%Y %H:%M")


def get_booking_rows(
    organization,
    date_from,
    date_to
):

    start = datetime.combine(

        date_from,

        time.min,

        tzinfo=BISHKEK_TZ

    )

    end = datetime.combine(

        date_to + timedelta(days=1),

        time.min,

        tzinfo=BISHKEK_TZ

    )

    bookings = Booking.objects.filter(

        barber__membership__organization=organization,

        start__gte=start,

        start__lt=end,

    ).select_related(

        "client",

        "barber",

        "service",

    ).order_by(

        "start",

        "id",

    )

    if bookings.count() > MAX_BOOKING_ROWS:

        raise ValidationError({

            "export":

                "Слишком много записей. "
                "Выберите меньший период."

        })

    rows = []

    for booking in bookings.iterator():

        rows.append([

            booking.id,

            booking.client.get_full_name()
            or booking.client.username,

            booking.barber.display_name,

            booking.service.name,

            format_datetime(booking.start),

            format_datetime(booking.end),

            booking.duration,

            money(booking.price),

            STATUS_LABELS.get(
                booking.status,
                booking.status
            ),

        ])

    return rows


def build_reports(
    organization,
    date_from,
    date_to,
    report_type
):

    reports = {}

    if report_type != "bookings":

        analytics = get_business_analytics(

            organization=organization,

            date_from=date_from,

            date_to=date_to,

        )

        summary = analytics["summary"]

        reports["summary"] = {

            "headers": [

                "Показатель",

                "Значение",

            ],

            "rows": [

                ["Организация", organization.name],

                ["Начало периода", date_from.isoformat()],

                ["Конец периода", date_to.isoformat()],

                ["Всего бронирований", summary["total_bookings"]],

                ["Подтверждено", summary["confirmed"]],

                ["В процессе", summary["in_progress"]],

                ["Завершено", summary["completed"]],

                ["Отменено", summary["cancelled"]],

                ["Неявки", summary["no_show"]],

                ["Оборот, сом", money(summary["turnover"])],

                ["Средний чек, сом", money(summary["average_check"])],

                ["Уникальные клиенты", summary["unique_clients"]],

                ["Повторные клиенты", summary["repeat_clients"]],

                ["Повторные клиенты, %", summary["repeat_rate"]],

                ["Процент отмен", summary["cancellation_rate"]],

                ["Процент выполнения", summary["completion_rate"]],

            ],

            "money_columns": [],

        }

        reports["daily"] = {

            "headers": [

                "Дата",

                "Всего записей",

                "Завершено",

                "Отменено",

                "Оборот, сом",

            ],

            "rows": [

                [

                    item["date"],

                    item["bookings_count"],

                    item["completed"],

                    item["cancelled"],

                    money(item["turnover"]),

                ]

                for item in analytics["daily"]

            ],

            "money_columns": [5],

        }

        reports["barbers"] = {

            "headers": [

                "ID мастера",

                "Мастер",

                "Всего записей",

                "Завершено",

                "Отменено",

                "Неявки",

                "Клиенты",

                "Оборот, сом",

                "Средний чек, сом",

                "Минут работы",

                "Процент выполнения",

            ],

            "rows": [

                [

                    item["id"],

                    item["name"],

                    item["total"],

                    item["completed"],

                    item["cancelled"],

                    item["no_show"],

                    item["clients"],

                    money(item["turnover"]),

                    money(item["average_check"]),

                    item["completed_minutes"],

                    item["completion_rate"],

                ]

                for item in analytics["barbers"]

            ],

            "money_columns": [8, 9],

        }

        reports["services"] = {

            "headers": [

                "ID услуги",

                "Услуга",

                "Выполнено",

                "Оборот, сом",

                "Доля выполненных услуг, %",

            ],

            "rows": [

                [

                    item["id"],

                    item["name"],

                    item["bookings_count"],

                    money(item["turnover"]),

                    item["share"],

                ]

                for item in analytics["popular_services"]

            ],

            "money_columns": [4],

        }

    if report_type in ["all", "bookings"]:

        reports["bookings"] = {

            "headers": [

                "ID записи",

                "Клиент",

                "Мастер",

                "Услуга",

                "Начало",

                "Конец",

                "Продолжительность, мин",

                "Стоимость, сом",

                "Статус",

            ],

            "rows": get_booking_rows(

                organization,

                date_from,

                date_to,

            ),

            "money_columns": [8],

        }

    if report_type == "all":

        return reports

    return {
        report_type: reports[report_type]
    }


def write_excel_sheet(
    worksheet,
    organization,
    date_from,
    date_to,
    report
):

    headers = report["headers"]

    rows = report["rows"]

    column_count = len(headers)

    worksheet.sheet_view.showGridLines = False

    worksheet.merge_cells(

        start_row=1,

        start_column=1,

        end_row=1,

        end_column=column_count,

    )

    title = worksheet.cell(

        row=1,

        column=1,

        value=safe_text(
            f"CUTMATCH | {organization.name}"
        )

    )

    title.font = Font(

        name="Calibri",

        size=20,

        bold=True,

        color="FFFFFF",

    )

    title.fill = PatternFill(

        fill_type="solid",

        fgColor="172B23",

    )

    title.alignment = Alignment(
        vertical="center"
    )

    for column in range(1, column_count + 1):

        worksheet.cell(
            1, column
        ).fill = title.fill

    worksheet.row_dimensions[1].height = 38

    worksheet.merge_cells(

        start_row=2,

        start_column=1,

        end_row=2,

        end_column=column_count,

    )

    subtitle = worksheet.cell(

        row=2,

        column=1,

        value=(
            f"Период: {date_from:%d.%m.%Y}"
            f" — {date_to:%d.%m.%Y}"
        )

    )

    subtitle.font = Font(

        name="Calibri",

        color="718078",

        italic=True,

        size=11,

    )

    worksheet.row_dimensions[2].height = 24

    header_row = 4

    for index, header in enumerate(
        headers,
        start=1
    ):

        cell = worksheet.cell(

            row=header_row,

            column=index,

            value=header,

        )

        cell.font = Font(

            bold=True,

            color="FFFFFF",

        )

        cell.fill = PatternFill(

            fill_type="solid",

            fgColor="176B50",

        )

        cell.alignment = Alignment(

            vertical="center",

            wrap_text=True,

        )

    worksheet.row_dimensions[
        header_row
    ].height = 34

    for row_index, row in enumerate(
        rows,
        start=5
    ):

        for column_index, value in enumerate(
            row,
            start=1
        ):

            cell = worksheet.cell(

                row=row_index,

                column=column_index,

                value=safe_text(value),

            )

            cell.font = Font(

                name="Calibri",

                size=11,

                color="17201D",

            )

            cell.alignment = Alignment(

                vertical="center",

            )

            cell.border = Border(

                bottom=Side(

                    style="thin",

                    color="E3EBE5",

                )

            )

            if row_index % 2 == 0:

                cell.fill = PatternFill(

                    fill_type="solid",

                    fgColor="F0F5F1",

                )

            if column_index in report[
                "money_columns"
            ]:

                cell.number_format = '#,##0.00'

            elif isinstance(value, Decimal):

                cell.number_format = '#,##0.00'

        worksheet.row_dimensions[
            row_index
        ].height = 22

    for index, header in enumerate(
        headers,
        start=1
    ):

        lengths = [len(header)]

        for row in rows:

            value = row[index - 1]

            lengths.append(
                len(str(value or ""))
            )

        width = min(
            45,
            max(14, max(lengths) + 3)
        )

        worksheet.column_dimensions[

            get_column_letter(index)

        ].width = width

    last_row = max(
        header_row,
        worksheet.max_row
    )

    worksheet.auto_filter.ref = (

        f"A{header_row}:"

        f"{get_column_letter(column_count)}"

        f"{last_row}"

    )

    worksheet.freeze_panes = "A5"


def export_excel(
    organization,
    date_from,
    date_to,
    report_type
):

    reports = build_reports(

        organization,

        date_from,

        date_to,

        report_type,

    )

    workbook = Workbook()

    workbook.remove(workbook.active)

    for report_key, report in reports.items():

        worksheet = workbook.create_sheet(

            title=REPORT_NAMES[report_key]

        )

        write_excel_sheet(

            worksheet,

            organization,

            date_from,

            date_to,

            report,

        )

    output = BytesIO()

    workbook.save(output)

    filename = (

        f"cutmatch_{organization.id}_"

        f"{report_type}_"

        f"{date_from}_{date_to}.xlsx"

    )

    response = HttpResponse(

        output.getvalue(),

        content_type=(

            "application/vnd.openxmlformats-"

            "officedocument.spreadsheetml.sheet"

        ),

    )

    response["Content-Disposition"] = (

        f'attachment; filename="{filename}"'

    )

    response["Cache-Control"] = "no-store"

    return response


def export_csv(
    organization,
    date_from,
    date_to,
    report_type
):

    if report_type == "all":

        report_type = "summary"

    reports = build_reports(

        organization,

        date_from,

        date_to,

        report_type,

    )

    report = reports[report_type]

    output = StringIO()

    writer = csv.writer(

        output,

        delimiter=";",

        quoting=csv.QUOTE_ALL,

    )

    writer.writerow(
        report["headers"]
    )

    for row in report["rows"]:

        writer.writerow([

            safe_text(value)

            for value in row

        ])

    filename = (

        f"cutmatch_{organization.id}_"

        f"{report_type}_"

        f"{date_from}_{date_to}.csv"

    )

    response = HttpResponse(

        output.getvalue().encode("utf-8-sig"),

        content_type="text/csv; charset=utf-8",

    )

    response["Content-Disposition"] = (

        f'attachment; filename="{filename}"'

    )

    response["Cache-Control"] = "no-store"

    return response
