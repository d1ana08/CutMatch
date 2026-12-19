from rest_framework import viewsets, mixins, filters

from rest_framework.permissions import (
    AllowAny,
    IsAuthenticated,
)

from .models import Organization, Membership
from .serializers import (
    OrganizationSerializer,
    MembershipSerializer,
)
from .permissions import IsOrganizationOwner


class OrganizationViewSet(
    viewsets.ReadOnlyModelViewSet
):
    serializer_class = OrganizationSerializer
    permission_classes = [AllowAny]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "name",
        "city",
        "district",
        "address",
    ]

    ordering_fields = [
        "name",
        "created_at",
    ]

    def get_queryset(self):
        queryset = Organization.objects.filter(
            status=Organization.Status.ACTIVE
        )

        organization_type = self.request.query_params.get(
            "type"
        )

        if organization_type:
            queryset = queryset.filter(
                type=organization_type
            )

        return queryset


class MyOrganizationViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet
):
    serializer_class = OrganizationSerializer

    permission_classes = [
        IsAuthenticated,
        IsOrganizationOwner,
    ]

    def get_queryset(self):
        return Organization.objects.filter(
            memberships__user=self.request.user,
            memberships__role=Membership.Role.OWNER,
            memberships__is_active=True
        ).distinct()


class MyMembershipViewSet(
    viewsets.ReadOnlyModelViewSet
):
    serializer_class = MembershipSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Membership.objects.filter(
            user=self.request.user,
            is_active=True
        )