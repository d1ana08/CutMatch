
from django.db import transaction
from django.utils import timezone

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import (
    ValidationError,
    PermissionDenied,
)

from bookings.models import Booking
from catalog.models import BarberProfile

from .models import Organization, Membership

from .permissions import (
    owned_organizations,
    check_owner,
)

from .team_serializers import TeamMemberSerializer


class TeamMemberViewSet(viewsets.ReadOnlyModelViewSet):

    serializer_class = TeamMemberSerializer

    permission_classes = [IsAuthenticated]


    def get_queryset(self):

        user = self.request.user

        if not user.is_authenticated:

            return Membership.objects.none()

        queryset = Membership.objects.filter(

            organization_id__in=owned_organizations(
                user
            )

        ).exclude(

            organization__status=(
                Organization.Status.BLOCKED
            )

        ).select_related(

            "organization",

            "user",

        ).order_by(

            "organization_id",

            "role",

            "id",

        )

        organization_id = (
            self.request.query_params.get(
                "organization"
            )
        )

        role = self.request.query_params.get(
            "role"
        )

        active = self.request.query_params.get(
            "active"
        )

        if organization_id:

            if not organization_id.isdigit():

                raise ValidationError(
                    "Некорректный ID организации."
                )

            queryset = queryset.filter(
                organization_id=int(organization_id)
            )

        if role:

            queryset = queryset.filter(
                role=role
            )

        if active == "true":

            queryset = queryset.filter(
                is_active=True
            )

        elif active == "false":

            queryset = queryset.filter(
                is_active=False
            )

        return queryset


    def validate_member(self, membership):

        check_owner(
            self.request.user,
            membership.organization_id
        )

        if membership.organization.status == Organization.Status.BLOCKED:

            raise PermissionDenied(
                "Организация заблокирована."
            )

        if membership.role == Membership.Role.OWNER:

            raise ValidationError(
                "Нельзя отключать владельца организации."
            )

        if membership.role != Membership.Role.BARBER:

            raise ValidationError(
                "Управление этой ролью пока недоступно."
            )


    @action(detail=True, methods=["post"])
    @transaction.atomic
    def deactivate(self, request, pk=None):

        membership = self.get_object()

        membership = Membership.objects.select_for_update().get(
            pk=membership.pk
        )

        self.validate_member(membership)

        if not membership.is_active:

            return Response(
                TeamMemberSerializer(membership).data
            )

        profiles = BarberProfile.objects.filter(
            membership=membership
        )

        has_active_bookings = Booking.objects.filter(

            barber__in=profiles

        ).filter(

            status__in=[
                "confirmed",
                "in_progress",
            ]

        ).exists()

        if has_active_bookings:

            raise ValidationError(
                "Нельзя отключить мастера, "
                "пока у него есть активные записи. "
                "Сначала завершите или отмените их."
            )

        membership.is_active = False

        membership.save(
            update_fields=["is_active"]
        )

        return Response(
            TeamMemberSerializer(membership).data
        )


    @action(detail=True, methods=["post"])
    @transaction.atomic
    def activate(self, request, pk=None):

        membership = self.get_object()

        membership = Membership.objects.select_for_update().get(
            pk=membership.pk
        )

        self.validate_member(membership)

        if not membership.user.is_active:

            raise ValidationError(
                "Аккаунт сотрудника заблокирован."
            )

        membership.is_active = True

        membership.save(
            update_fields=["is_active"]
        )

        BarberProfile.objects.get_or_create(

            membership=membership,

            defaults={

                "display_name": (
                    membership.user.get_full_name()
                    or membership.user.username
                )

            }

        )

        return Response(
            TeamMemberSerializer(membership).data
        )
