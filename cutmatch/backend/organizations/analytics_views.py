
from datetime import date, timedelta

from django.utils import timezone

from django.shortcuts import get_object_or_404

from rest_framework.views import APIView

from rest_framework.permissions import IsAuthenticated

from rest_framework.exceptions import ValidationError

from rest_framework.response import Response

from organizations.models import (
    Organization,
    Membership,
)

from .analytics_services import (
    BISHKEK_TZ,
    get_business_analytics,
)


class BusinessAnalyticsView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        organization_id = request.query_params.get(
            "organization"
        )

        if (

            not organization_id

            or not organization_id.isdigit()

            or int(organization_id) <= 0

        ):

            raise ValidationError({

                "organization":
                    "Укажите ID организации."

            })


        # Проверка прав владельца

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

            pk=int(organization_id),

        )


        # Определение периода

        today = timezone.now().astimezone(
            BISHKEK_TZ
        ).date()

        date_from_value = request.query_params.get(

            "date_from",

            (today - timedelta(days=29)).isoformat()

        )

        date_to_value = request.query_params.get(

            "date_to",

            today.isoformat()

        )

        try:

            date_from = date.fromisoformat(
                date_from_value
            )

            date_to = date.fromisoformat(
                date_to_value
            )

        except ValueError:

            raise ValidationError({

                "date":
                    "Используйте формат YYYY-MM-DD."

            })

        if date_from > date_to:

            raise ValidationError({

                "date":
                    "Начальная дата не может быть позже конечной."

            })

        if (date_to - date_from).days > 365:

            raise ValidationError({

                "date":
                    "Максимальный период аналитики — 366 дней."

            })

        if date_to > today:

            raise ValidationError({

                "date_to":
                    "Конечная дата не может быть в будущем."

            })


        # Получаем аналитику

        data = get_business_analytics(

            organization=organization,

            date_from=date_from,

            date_to=date_to,

        )

        return Response(data)
