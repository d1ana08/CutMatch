
from rest_framework import serializers

from .models import BarberProfile


class PersonalBarberSerializer(serializers.ModelSerializer):

    organization = serializers.IntegerField(
        source="membership.organization_id",
        read_only=True
    )

    organization_name = serializers.CharField(
        source="membership.organization.name",
        read_only=True
    )

    organization_status = serializers.CharField(
        source="membership.organization.status",
        read_only=True
    )

    class Meta:

        model = BarberProfile

        fields = [
            "id",
            "organization",
            "organization_name",
            "organization_status",
            "display_name",
            "specialization",
            "description",
            "photo_url",
            "experience",
            "is_active",
        ]

        read_only_fields = [
            "id",
            "organization",
            "organization_name",
            "organization_status",
            "is_active",
        ]

    def validate_experience(self, value):

        if not 0 <= value <= 80:

            raise serializers.ValidationError(
                "Опыт работы должен быть от 0 до 80 лет."
            )

        return value
