
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from organizations.models import Organization
from organizations.permissions import owned_organizations

from .models import Schedule, TimeOff

from .dashboard_serializers import (
    DashboardScheduleSerializer,
    DashboardTimeOffSerializer,
)


class DashboardScheduleViewSet(viewsets.ModelViewSet):

    serializer_class = DashboardScheduleSerializer

    permission_classes = [IsAuthenticated]


    def get_queryset(self):

        if not self.request.user.is_authenticated:

            return Schedule.objects.none()

        queryset = Schedule.objects.filter(

            barber__membership__organization_id__in=(
                owned_organizations(self.request.user)
            )

        ).exclude(

            barber__membership__organization__status=(
                Organization.Status.BLOCKED
            )

        ).select_related(

            "barber",
            "barber__membership"

        ).order_by(

            "barber_id",
            "weekday"

        )

        barber_id = self.request.query_params.get(
            "barber"
        )

        if barber_id:

            if not barber_id.isdigit():
                return queryset.none()

            queryset = queryset.filter(
                barber_id=int(barber_id)
            )

        return queryset


class DashboardTimeOffViewSet(viewsets.ModelViewSet):

    serializer_class = DashboardTimeOffSerializer

    permission_classes = [IsAuthenticated]


    def get_queryset(self):

        if not self.request.user.is_authenticated:

            return TimeOff.objects.none()

        queryset = TimeOff.objects.filter(

            barber__membership__organization_id__in=(
                owned_organizations(self.request.user)
            )

        ).exclude(

            barber__membership__organization__status=(
                Organization.Status.BLOCKED
            )

        ).select_related(

            "barber",
            "barber__membership"

        ).order_by(

            "start",
            "id"

        )

        barber_id = self.request.query_params.get(
            "barber"
        )

        if barber_id:

            if not barber_id.isdigit():
                return queryset.none()

            queryset = queryset.filter(
                barber_id=int(barber_id)
            )

        return queryset
