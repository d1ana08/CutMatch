from rest_framework import viewsets, filters

from rest_framework.permissions import AllowAny
from rest_framework.decorators import action
from rest_framework.response import Response

from organizations.models import Organization, Membership

from .models import BarberProfile, Service
from .serializers import (
    BarberSerializer,
    ServiceSerializer,
)


class BarberViewSet(viewsets.ReadOnlyModelViewSet):

    serializer_class = BarberSerializer
    permission_classes = [AllowAny]

    filter_backends = [filters.SearchFilter]

    search_fields = [
        "display_name",
        "specialization",
        "membership__organization__name",
        "membership__organization__district",
    ]

    def get_queryset(self):
        return BarberProfile.objects.filter(
            is_active=True,
            membership__is_active=True,
            membership__role=Membership.Role.BARBER,
            membership__organization__status=(
                Organization.Status.ACTIVE
            )
        ).select_related(
            "membership__organization"
        )

    @action(detail=True, methods=["get"])
    def services(self, request, pk=None):
        barber = self.get_object()

        services = Service.objects.filter(
            barber_services__barber=barber,
            organization=barber.membership.organization,
            is_active=True
        )

        return Response(
            ServiceSerializer(services, many=True).data
        )


class ServiceViewSet(viewsets.ReadOnlyModelViewSet):

    serializer_class = ServiceSerializer
    permission_classes = [AllowAny]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = ["name", "description"]

    ordering_fields = ["price", "duration"]

    def get_queryset(self):
        return Service.objects.filter(
            is_active=True,
            organization__status=Organization.Status.ACTIVE
        )