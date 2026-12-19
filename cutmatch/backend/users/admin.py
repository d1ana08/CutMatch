
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = (
        "email",
        "username",
        "phone",
        "is_active",
        "is_staff",
        "date_joined",
    )

    search_fields = (
        "email",
        "username",
        "phone",
    )

    list_filter = (
        "is_active",
        "is_staff",
        "date_joined",
    )

    ordering = ("-date_joined",)

    fieldsets = UserAdmin.fieldsets + (
        ("Дополнительная информация", {
            "fields": ("phone",)
        }),
    )
