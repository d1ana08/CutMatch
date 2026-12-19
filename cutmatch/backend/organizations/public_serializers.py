
from rest_framework import serializers

from catalog.models import BarberProfile, Service

from .models import Organization


class PublicOrganizationBarberSerializer(
    serializers.ModelSerializer
):

    class Meta:

        model = BarberProfile

        fields = [
            "id",
            "display_name",
            "specialization",
            "description",
            "photo_url",
            "experience",
        ]


class PublicOrganizationServiceSerializer(
    serializers.ModelSerializer
):

    class Meta:

        model = Service

        fields = [
            "id",
            "name",
            "description",
            "price",
            "duration",
        ]


class PublicOrganizationSerializer(
    serializers.ModelSerializer
):

    barbers_count = serializers.IntegerField(
        read_only=True
    )

    services_count = serializers.IntegerField(
        read_only=True
    )

    class Meta:

        model = Organization

        fields = [
            "id",
            "name",
            "type",
            "description",
            "city",
            "district",
            "address",
            "phone",
            "barbers_count",
            "services_count",
        ]

        read_only_fields = fields
