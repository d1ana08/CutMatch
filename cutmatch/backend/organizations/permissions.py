
from rest_framework.permissions import BasePermission
from rest_framework.exceptions import PermissionDenied

from .models import Membership


def owned_organizations(user):

    return Membership.objects.filter(
        user=user,
        role=Membership.Role.OWNER,
        is_active=True
    ).values_list("organization_id", flat=True)


def check_owner(user, organization_id):

    if not Membership.objects.filter(
        user=user,
        organization_id=organization_id,
        role=Membership.Role.OWNER,
        is_active=True
    ).exists():

        raise PermissionDenied(
            "У вас нет прав на управление этой организацией."
        )


class IsOrganizationOwner(BasePermission):

    def has_object_permission(self, request, view, obj):

        return Membership.objects.filter(
            organization=obj,
            user=request.user,
            role=Membership.Role.OWNER,
            is_active=True
        ).exists()
