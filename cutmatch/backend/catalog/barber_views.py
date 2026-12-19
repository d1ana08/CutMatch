
from zoneinfo import ZoneInfo

from django.utils.dateparse import parse_date
from django.db.models.functions import TruncDate

from rest_framework import viewsets, mixins
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import ValidationError

from organizations.models import Organization, Membership

from bookings.models import Booking
from bookings.dashboard_serializers import (
    DashboardBookingSerializer,
)

from schedules.models import Schedule, TimeOff

from schedules.dashboard_serializers import (
    DashboardScheduleSerializer,
    DashboardTimeOffSerializer,
)

from .models import BarberProfile, Service
from .dashboard_serializers import DashboardServiceSerializer
from .barber_serializers import PersonalBarberSerializer


def personal_barbers(user):

    if not user.is_authenticated:

        return BarberProfile.objects.none()

    return BarberProfile.objects.filter(

        membership__user=user,

        membership__role=Membership.Role.BARBER,

        membership__is_active=True,

        is_active=True

    ).exclude(

        membership__organization__status=(
            Organization.Status.BLOCKED
        )

    ).select_related(

        "membership__organization"

    )


def filter_by_barber(queryset, request):

    barber_id = request.query_params.get("barber")

    if barber_id:

        if not barber_id.isdigit():

            raise ValidationError(
                "Некорректный ID мастера."
            )

        queryset = queryset.filter(
            barber_id=int(barber_id)
        )

    return queryset


class PersonalBarberViewSet(

    mixins.ListModelMixin,

    mixins.RetrieveModelMixin,

    mixins.UpdateModelMixin,

    viewsets.GenericViewSet

):

    serializer_class = PersonalBarberSerializer

    permission_classes = [IsAuthenticated]

    http_method_names = [
        "get",
        "patch",
        "head",
        "options",
    ]

    def get_queryset(self):

        return personal_barbers(
            self.request.user
        ).order_by("id")


class PersonalBookingViewSet(
    viewsets.ReadOnlyModelViewSet
):

    serializer_class = DashboardBookingSerializer

    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        queryset = Booking.objects.filter(

            barber__in=personal_barbers(
                self.request.user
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

        queryset = filter_by_barber(
            queryset,
            self.request
        )

        booking_status = self.request.query_params.get(
            "status"
        )

        selected_date = self.request.query_params.get(
            "date"
        )

        if booking_status:

            queryset = queryset.filter(
                status=booking_status
            )

        if selected_date:

            try:

                date = parse_date(selected_date)

            except ValueError:

                date = None

            if date is None:

                raise ValidationError(
                    "Некорректная дата."
                )

            queryset = queryset.annotate(

                local_date=TruncDate(
                    "start",
                    tzinfo=ZoneInfo("Asia/Bishkek")
                )

            ).filter(
                local_date=date
            )

        return queryset


class PersonalServiceViewSet(
    viewsets.ReadOnlyModelViewSet
):

    serializer_class = DashboardServiceSerializer

    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        from .models import BarberService

        barbers = personal_barbers(
            self.request.user
        )

        barber_id = self.request.query_params.get(
            "barber"
        )

        if barber_id:

            if not barber_id.isdigit():

                raise ValidationError(
                    "Некорректный ID мастера."
                )

            barbers = barbers.filter(
                id=int(barber_id)
            )

        service_ids = BarberService.objects.filter(

            barber__in=barbers

        ).values_list(

            "service_id",
            flat=True

        )

        return Service.objects.filter(

            id__in=service_ids,

            is_active=True

        ).order_by("id")


class PersonalScheduleViewSet(
    viewsets.ReadOnlyModelViewSet
):

    serializer_class = DashboardScheduleSerializer

    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        queryset = Schedule.objects.filter(

            barber__in=personal_barbers(
                self.request.user
            )

        ).select_related(

            "barber"

        ).order_by(

            "barber_id",
            "weekday"

        )

        return filter_by_barber(
            queryset,
            self.request
        )


class PersonalTimeOffViewSet(
    viewsets.ReadOnlyModelViewSet
):

    serializer_class = DashboardTimeOffSerializer

    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        queryset = TimeOff.objects.filter(

            barber__in=personal_barbers(
                self.request.user
            )

        ).select_related(

            "barber"

        ).order_by(

            "start",
            "id"

        )

        return filter_by_barber(
            queryset,
            self.request
        )
