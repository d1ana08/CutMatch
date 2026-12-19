
from rest_framework import serializers

from organizations.permissions import check_owner
from organizations.models import Organization

from .models import Schedule, TimeOff


class DashboardScheduleSerializer(serializers.ModelSerializer):

    barber_name = serializers.CharField(
        source="barber-dashboard.display_name",
        read_only=True
    )

    class Meta:

        model = Schedule

        fields = [
            "id",
            "barber",
            "barber_name",
            "weekday",
            "start_time",
            "end_time",
            "is_working",
        ]

        read_only_fields = ["id"]


    def validate(self, attrs):

        instance = self.instance

        barber = attrs.get(
            "barber",
            getattr(instance, "barber", None)
        )

        weekday = attrs.get(
            "weekday",
            getattr(instance, "weekday", None)
        )

        start_time = attrs.get(
            "start_time",
            getattr(instance, "start_time", None)
        )

        end_time = attrs.get(
            "end_time",
            getattr(instance, "end_time", None)
        )

        organization = barber.membership.organization

        check_owner(
            self.context["request"].user,
            organization.id
        )

        if organization.status == Organization.Status.BLOCKED:

            raise serializers.ValidationError(
                "Организация заблокирована."
            )

        if instance and instance.barber_id != barber.id:

            raise serializers.ValidationError(
                "Нельзя перенести расписание другому мастеру."
            )

        if weekday is None or not 0 <= weekday <= 6:

            raise serializers.ValidationError({
                "weekday": "Выберите день недели от 0 до 6."
            })

        if start_time and end_time and start_time >= end_time:

            raise serializers.ValidationError({
                "end_time": "Окончание должно быть позже начала."
            })

        return attrs


class DashboardTimeOffSerializer(serializers.ModelSerializer):

    barber_name = serializers.CharField(
        source="barber-dashboard.display_name",
        read_only=True
    )

    class Meta:

        model = TimeOff

        fields = [
            "id",
            "barber",
            "barber_name",
            "start",
            "end",
            "reason",
        ]

        read_only_fields = ["id"]


    def validate(self, attrs):

        instance = self.instance

        barber = attrs.get(
            "barber",
            getattr(instance, "barber", None)
        )

        start = attrs.get(
            "start",
            getattr(instance, "start", None)
        )

        end = attrs.get(
            "end",
            getattr(instance, "end", None)
        )

        organization = barber.membership.organization

        check_owner(
            self.context["request"].user,
            organization.id
        )

        if organization.status == Organization.Status.BLOCKED:

            raise serializers.ValidationError(
                "Организация заблокирована."
            )

        if instance and instance.barber_id != barber.id:

            raise serializers.ValidationError(
                "Нельзя перенести отсутствие другому мастеру."
            )

        if start and end and start >= end:

            raise serializers.ValidationError({
                "end": "Окончание должно быть позже начала."
            })

        queryset = TimeOff.objects.filter(
            barber=barber,
            start__lt=end,
            end__gt=start
        )

        if instance:

            queryset = queryset.exclude(
                id=instance.id
            )

        if queryset.exists():

            raise serializers.ValidationError(
                "Этот период пересекается с другим отсутствием."
            )

        return attrs
