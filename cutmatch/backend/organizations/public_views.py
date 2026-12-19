
from django.db.models import Count, Q

from rest_framework import viewsets, filters
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from catalog.models import BarberProfile, Service

from .models import Organization, Membership

from .public_serializers import (
    PublicOrganizationSerializer,
    PublicOrganizationBarberSerializer,
    PublicOrganizationServiceSerializer,
)


class PublicOrganizationViewSet(
    viewsets.ReadOnlyModelViewSet
):

    serializer_class = PublicOrganizationSerializer

    permission_classes = [AllowAny]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "name",
        "description",
        "city",
        "district",
        "address",
    ]

    ordering_fields = [
        "id",
        "name",
        "barbers_count",
        "services_count",
    ]

    ordering = ["name", "id"]

    def get_queryset(self):

        queryset = Organization.objects.filter(
            status=Organization.Status.ACTIVE
        )

        organization_type = (
            self.request.query_params.get("type")
        )

        city = self.request.query_params.get("city")

        district = self.request.query_params.get(
            "district"
        )

        if organization_type:

            queryset = queryset.filter(
                type=organization_type
            )

        if city:

            queryset = queryset.filter(
                city__iexact=city
            )

        if district:

            queryset = queryset.filter(
                district__icontains=district
            )

        # Подзапросы позволяют не зависеть
        # от названий обратных связей моделей.

        from django.db.models import (
            OuterRef,
            Subquery,
            IntegerField,
            Value,
        )

        from django.db.models.functions import Coalesce

        barber_counts = BarberProfile.objects.filter(

            membership__organization_id=OuterRef("pk"),

            membership__role=Membership.Role.BARBER,

            membership__is_active=True,

            membership__user__is_active=True,

            is_active=True,

        ).order_by().values(

            "membership__organization_id"

        ).annotate(

            total=Count("id")

        ).values("total")

        service_counts = Service.objects.filter(

            organization_id=OuterRef("pk"),

            is_active=True,

        ).order_by().values(

            "organization_id"

        ).annotate(

            total=Count("id")

        ).values("total")

        return queryset.annotate(

            barbers_count=Coalesce(
                Subquery(
                    barber_counts,
                    output_field=IntegerField()
                ),
                Value(0)
            ),

            services_count=Coalesce(
                Subquery(
                    service_counts,
                    output_field=IntegerField()
                ),
                Value(0)
            ),

        ).order_by("name", "id")


    @action(detail=True, methods=["get"])
    def barbers(self, request, pk=None):

        organization = self.get_object()

        queryset = BarberProfile.objects.filter(

            membership__organization=organization,

            membership__role=Membership.Role.BARBER,

            membership__is_active=True,

            membership__user__is_active=True,

            is_active=True,

        ).order_by("display_name", "id")

        page = self.paginate_queryset(queryset)

        if page is not None:

            serializer = (
                PublicOrganizationBarberSerializer(
                    page,
                    many=True
                )
            )

            return self.get_paginated_response(
                serializer.data
            )

        return Response(
            PublicOrganizationBarberSerializer(
                queryset,
                many=True
            ).data
        )


    @action(detail=True, methods=["get"])
    def services(self, request, pk=None):

        organization = self.get_object()

        queryset = Service.objects.filter(

            organization=organization,

            is_active=True,

        ).order_by("name", "id")

        page = self.paginate_queryset(queryset)

        if page is not None:

            serializer = (
                PublicOrganizationServiceSerializer(
                    page,
                    many=True
                )
            )

            return self.get_paginated_response(
                serializer.data
            )

        return Response(
            PublicOrganizationServiceSerializer(
                queryset,
                many=True
            ).data
        )
