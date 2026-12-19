
from django.contrib import admin

from .models import Invitation


@admin.register(Invitation)
class InvitationAdmin(admin.ModelAdmin):

    list_display = (
        "id",
        "organization",
        "recipient",
        "invited_by",
        "status",
        "created_at",
    )

    list_filter = (
        "status",
        "created_at",
    )

    search_fields = (
        "organization__name",
        "recipient__email",
        "invited_by__email",
    )

    readonly_fields = (
        "organization",
        "recipient",
        "invited_by",
        "status",
        "created_at",
        "responded_at",
    )

    def has_add_permission(self, request):

        return False

    def has_delete_permission(self, request, obj=None):

        return False
