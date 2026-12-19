from django.contrib import admin

from .models import Booking, BookingAudit


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):

    list_display = (
        "client",
        "barber",
        "service",
        "start",
        "price",
        "status",
    )

    list_filter = ("status", "organization")

    search_fields = (
        "client__email",
        "barber__display_name",
    )

    readonly_fields = [
        field.name
        for field in Booking._meta.fields
    ]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(BookingAudit)
class BookingAuditAdmin(admin.ModelAdmin):

    list_display = (
        "booking",
        "actor",
        "action",
        "created_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False