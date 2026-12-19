from django.contrib import admin

from .models import Schedule, TimeOff


@admin.register(Schedule)
class ScheduleAdmin(admin.ModelAdmin):

    list_display = (
        "barber",
        "weekday",
        "start_time",
        "end_time",
        "is_working",
    )

    list_filter = ("weekday", "is_working")


@admin.register(TimeOff)
class TimeOffAdmin(admin.ModelAdmin):

    list_display = (
        "barber",
        "start",
        "end",
        "reason",
    )