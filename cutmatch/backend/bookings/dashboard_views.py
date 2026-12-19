
from zoneinfo import ZoneInfo

from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import ValidationError

from django.utils.dateparse import parse_date
from django.db.models.functions import TruncDate

from organizations.permissions import owned_organizations

from .models import Booking
from .dashboard_serializers import DashboardBookingSerializer


class DashboardBookingViewSet(viewsets.ReadOnlyModelViewSet):

    serializer_class = DashboardBookingSerializer

    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        user = self.request.user

        if not user.is_authenticated:
            return Booking.objects.none()

        queryset = Booking.objects.filter(
            barber__membership__organization_id__in=(
                owned_organizations(user)
            )
        ).select_related(
            "client",
            "barber",
            "service",
            "barber__membership__organization"
        ).order_by(
            "-start",
            "-id"
        )

        organization = self.request.query_params.get(
            "organization"
        )

        barber = self.request.query_params.get(
            "barber"
        )

        booking_status = self.request.query_params.get(
            "status"
        )

        date = self.request.query_params.get(
            "date"
        )

        if organization:

            if not organization.isdigit():
                raise ValidationError(
                    "Некорректный ID организации."
                )

            queryset = queryset.filter(
                barber__membership__organization_id=int(
                    organization
                )
            )

        if barber:

            if not barber.isdigit():
                raise ValidationError(
                    "Некорректный ID мастера."
                )

            queryset = queryset.filter(
                barber_id=int(barber)
            )

        if booking_status:

            queryset = queryset.filter(
                status=booking_status
            )

        if date:

            try:
                selected_date = parse_date(date)
            except ValueError:
                selected_date = None

            if selected_date is None:

                raise ValidationError(
                    "Некорректная дата."
                )

            queryset = queryset.annotate(

                local_date=TruncDate(
                    "start",
                    tzinfo=ZoneInfo("Asia/Bishkek")
                )

            ).filter(
                local_date=selected_date
            )

        return queryset
