
from datetime import date, timedelta

from django.shortcuts import get_object_or_404

from django.utils import timezone

from rest_framework.views import APIView

from rest_framework.permissions import IsAuthenticated

from rest_framework.exceptions import ValidationError

from rest_framework.throttling import UserRateThrottle

from organizations.models import (
    Organization,
    Membership,
)

from .analytics_services import BISHKEK_TZ

from .export_services import (
    export_excel,
    export_csv,
)


class ReportExportThrottle(UserRateThrottle):

    scope = "report_export"

    rate = "30/hour"


class ReportExportView(APIView):

    permission_classes = [IsAuthenticated]

    throttle_classes = [
        ReportExportThrottle,
    ]

    def get(self, request):

        params = request.query_params

        # Проверка организации

        try:

            organization_id = int(
                params.get("organization", "")
            )

            if not 0 < organization_id < 2**63:

                raise ValueError

        except (ValueError, TypeError):

            raise ValidationError({

                "organization":

                    "Укажите корректный ID организации."

            })

        owned_ids = Membership.objects.filter(

            user=request.user,

            role=Membership.Role.OWNER,

            is_active=True,

        ).values("organization_id")

        organization = get_object_or_404(

            Organization.objects.filter(

                id__in=owned_ids

            ).exclude(

                status=Organization.Status.BLOCKED

            ),

            pk=organization_id,

        )

        # Проверка формата

        file_format = params.get(
            "file_format",
            "xlsx"
        ).lower()

        if file_format not in [
            "xlsx",
            "csv",
        ]:

            raise ValidationError({

                "file_format":

                    "Доступные форматы: xlsx, csv."

            })

        # Проверка типа отчёта

        report_type = params.get(

            "report",

            "all",

        )

        allowed_reports = [

            "all",

            "summary",

            "daily",

            "barbers",

            "services",

            "bookings",

        ]

        if report_type not in allowed_reports:

            raise ValidationError({

                "report":

                    "Неизвестный тип отчёта."

            })

        # Проверка периода

        today = timezone.now().astimezone(
            BISHKEK_TZ
        ).date()

        try:

            date_from = date.fromisoformat(

                params.get(

                    "date_from",

                    (
                        today - timedelta(days=29)
                    ).isoformat(),

                )

            )

            date_to = date.fromisoformat(

                params.get(

                    "date_to",

                    today.isoformat(),

                )

            )

        except ValueError:

            raise ValidationError({

                "date":

                    "Используйте формат YYYY-MM-DD."

            })

        if date_from > date_to:

            raise ValidationError({

                "date":

                    "Начальная дата позже конечной."

            })

        if date_to > today:

            raise ValidationError({

                "date_to":

                    "Дата не может быть в будущем."

            })

        if (date_to - date_from).days > 365:

            raise ValidationError({

                "date":

                    "Максимальный период — 366 дней."

            })

        # Генерация отчёта

        if file_format == "xlsx":

            return export_excel(

                organization,

                date_from,

                date_to,

                report_type,

            )

        return export_csv(

            organization,

            date_from,

            date_to,

            report_type,

        )
