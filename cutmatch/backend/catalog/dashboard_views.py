
from rest_framework import viewsets, mixins, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from organizations.models import Organization
from organizations.permissions import owned_organizations

from .models import BarberProfile, Service, BarberService

from .dashboard_serializers import (
    DashboardBarberSerializer,
    CreateBarberSerializer,
    DashboardServiceSerializer,
    DashboardBarberServiceSerializer,
)


class DashboardBarberViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet
):

    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):

        if self.action == "create":
            return CreateBarberSerializer

        return DashboardBarberSerializer

    def get_queryset(self):

        if not self.request.user.is_authenticated:
            return BarberProfile.objects.none()

        return BarberProfile.objects.filter(
            membership__organization_id__in=owned_organizations(
                self.request.user
            )
        ).exclude(
            membership__organization__status=Organization.Status.BLOCKED
        ).select_related(
            "membership__organization"
        ).order_by("id")

    def create(self, request, *args, **kwargs):

        serializer = self.get_serializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        barber = serializer.save()

        return Response(
            DashboardBarberSerializer(barber).data,
            status=status.HTTP_201_CREATED
        )


class DashboardServiceViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet
):

    serializer_class = DashboardServiceSerializer

    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        if not self.request.user.is_authenticated:
            return Service.objects.none()

        return Service.objects.filter(
            organization_id__in=owned_organizations(
                self.request.user
            )
        ).exclude(
            organization__status=Organization.Status.BLOCKED
        ).order_by("id")


class DashboardBarberServiceViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet
):

    serializer_class = DashboardBarberServiceSerializer

    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        if not self.request.user.is_authenticated:
            return BarberService.objects.none()

        organizations = owned_organizations(
            self.request.user
        )

        return BarberService.objects.filter(
            barber__membership__organization_id__in=organizations,
            service__organization_id__in=organizations
        ).exclude(
            barber__membership__organization__status=(
                Organization.Status.BLOCKED
            )
        ).select_related(
            "barber",
            "service"
        ).order_by("id")
