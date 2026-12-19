
from django.contrib import admin

from .models import MediaImage


@admin.register(MediaImage)
class MediaImageAdmin(admin.ModelAdmin):

    list_display = (

        "id",

        "kind",

        "uploaded_by",

        "barber",

        "organization",

        "created_at",

    )

    list_filter = (

        "kind",

        "created_at",

    )

    search_fields = (

        "uploaded_by__username",

        "uploaded_by__email",

        "caption",

    )

    readonly_fields = (

        "uploaded_by",

        "kind",

        "image",

        "barber",

        "organization",

        "caption",

        "created_at",

    )

    def has_add_permission(self, request):

        return False

    def has_delete_permission(self, request, obj=None):

        return False
