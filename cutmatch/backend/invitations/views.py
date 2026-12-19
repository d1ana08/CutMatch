
from django.db import transaction, IntegrityError
from django.utils import timezone

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import (
    PermissionDenied,
    ValidationError,
    NotFound,
)

from organizations.models import Organization, Membership
from organizations.permissions import (
    owned_organizations,
    check_owner,
)

from catalog.models import BarberProfile

from .models import Invitation

from .serializers import (
    InvitationSerializer,
    CreateInvitationSerializer,
)


class InvitationViewSet(viewsets.GenericViewSet):

    permission_classes = [IsAuthenticated]

    serializer_class = InvitationSerializer


    def get_queryset(self):

        user = self.request.user

        if not user.is_authenticated:

            return Invitation.objects.none()

        return Invitation.objects.filter(
            recipient=user
        ).select_related(
            "organization",
            "invited_by",
            "recipient"
        )


    def get_serializer_class(self):

        if self.action == "create":

            return CreateInvitationSerializer

        return InvitationSerializer


    def create(self, request):

        serializer = self.get_serializer(
            data=request.data
        )

        serializer.is_valid(
            raise_exception=True
        )

        invitation = serializer.save()

        return Response(
            InvitationSerializer(invitation).data,
            status=status.HTTP_201_CREATED
        )


    @action(detail=False, methods=["get"])
    def received(self, request):

        queryset = self.get_queryset()

        page = self.paginate_queryset(queryset)

        if page is not None:

            serializer = InvitationSerializer(
                page,
                many=True
            )

            return self.get_paginated_response(
                serializer.data
            )

        return Response(
            InvitationSerializer(
                queryset,
                many=True
            ).data
        )


    @action(detail=False, methods=["get"])
    def sent(self, request):

        queryset = Invitation.objects.filter(
            organization_id__in=owned_organizations(
                request.user
            )
        ).select_related(
            "organization",
            "recipient",
            "invited_by"
        )

        page = self.paginate_queryset(queryset)

        if page is not None:

            serializer = InvitationSerializer(
                page,
                many=True
            )

            return self.get_paginated_response(
                serializer.data
            )

        return Response(
            InvitationSerializer(
                queryset,
                many=True
            ).data
        )


    @action(detail=True, methods=["post"])
    @transaction.atomic
    def accept(self, request, pk=None):

        invitation = self.get_object()

        if invitation.organization.status == Organization.Status.BLOCKED:

            raise ValidationError(
                "Организация заблокирована."
            )

        check_owner(
            invitation.invited_by,
            invitation.organization_id
        )

        updated = Invitation.objects.filter(
            id=invitation.id,
            status=Invitation.Status.PENDING
        ).update(
            status=Invitation.Status.ACCEPTED,
            responded_at=timezone.now()
        )

        if not updated:

            raise ValidationError(
                "Приглашение уже обработано."
            )

        membership, created = Membership.objects.get_or_create(
            organization=invitation.organization,
            user=request.user,
            role=Membership.Role.BARBER,
            defaults={
                "is_active": True
            }
        )

        if not membership.is_active:

            raise ValidationError(
                "Роль мастера деактивирована."
            )

        BarberProfile.objects.get_or_create(
            membership=membership,
            defaults={
                "display_name": (
                    request.user.get_full_name()
                    or request.user.username
                )
            }
        )

        invitation.refresh_from_db()

        from notifications.services import notify_invitation_response
        notify_invitation_response(invitation)

        return Response(
            InvitationSerializer(invitation).data
        )


    @action(detail=True, methods=["post"])
    @transaction.atomic
    def reject(self, request, pk=None):

        invitation = self.get_object()

        updated = Invitation.objects.filter(
            id=invitation.id,
            status=Invitation.Status.PENDING
        ).update(
            status=Invitation.Status.REJECTED,
            responded_at=timezone.now()
        )

        if not updated:

            raise ValidationError(
                "Приглашение уже обработано."
            )

        invitation.refresh_from_db()

        from notifications.services import notify_invitation_response
        notify_invitation_response(invitation)

        return Response(
            InvitationSerializer(invitation).data
        )


    @action(detail=True, methods=["post"])
    @transaction.atomic
    def cancel(self, request, pk=None):

        invitation = Invitation.objects.filter(
            id=pk,
            organization_id__in=owned_organizations(
                request.user
            )
        ).first()

        if invitation is None:

            raise NotFound(
                "Приглашение не найдено."
            )

        updated = Invitation.objects.filter(
            id=invitation.id,
            status=Invitation.Status.PENDING
        ).update(
            status=Invitation.Status.CANCELLED,
            responded_at=timezone.now()
        )

        if not updated:

            raise ValidationError(
                "Приглашение уже обработано."
            )

        invitation.refresh_from_db()

        return Response(
            InvitationSerializer(invitation).data
        )
