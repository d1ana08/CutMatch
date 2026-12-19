from django.contrib import admin

from .models import Review


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):

    list_display = (
        "booking",
        "rating",
        "created_at",
    )

    list_filter = ("rating",)

    readonly_fields = (
        "booking",
        "rating",
        "comment",
        "created_at",
    )

    def has_add_permission(self, request):
        return False