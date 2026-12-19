from rest_framework import serializers

from .models import (
    BarberProfile,
    Service,
    BarberService,
)


class BarberSerializer(serializers.ModelSerializer):

    organization = serializers.UUIDField(
        source="membership.organization_id",
        read_only=True
    )

    organization_name = serializers.CharField(
        source="membership.organization.name",
        read_only=True
    )

    address = serializers.CharField(
        source="membership.organization.address",
        read_only=True
    )

    class Meta:
        model = BarberProfile

        fields = [
            "id",
            "display_name",
            "organization",
            "organization_name",
            "address",
            "specialization",
            "description",
            "photo_url",
            "experience",
        ]


class ServiceSerializer(serializers.ModelSerializer):

    class Meta:
        model = Service

        fields = [
            "id",
            "organization",
            "name",
            "description",
            "price",
            "duration",
        ]

    def validate_duration(self, value):
        if value % 15 != 0:
            raise serializers.ValidationError(
                "Длительность должна быть кратна 15 минутам."
            )

        return value


class BarberServiceSerializer(
    serializers.ModelSerializer
):
    service = ServiceSerializer(read_only=True)

    class Meta:
        model = BarberService
        fields = ["id", "barber", "service"]