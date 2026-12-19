from django.contrib import admin

from .models import (
    BarberProfile,
    Service,
    BarberService,
)


@admin.register(BarberProfile)
class BarberAdmin(admin.ModelAdmin):

    list_display = (
        "display_name",
        "specialization",
        "experience",
        "is_active",
    )

    search_fields = (
        "display_name",
        "specialization",
    )


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):

    list_display = (
        "name",
        "organization",
        "price",
        "duration",
        "is_active",
    )

    list_filter = ("is_active", "organization")


admin.site.register(BarberService)