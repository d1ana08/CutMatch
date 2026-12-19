
from rest_framework import serializers

from .models import Booking


class DashboardBookingSerializer(serializers.ModelSerializer):

    barber_name = serializers.CharField(
        source="barber-dashboard.display_name",
        read_only=True
    )

    service_name = serializers.CharField(
        source="service.name",
        read_only=True
    )

    organization = serializers.IntegerField(
        source="barber-dashboard.membership.organization_id",
        read_only=True
    )

    organization_name = serializers.CharField(
        source="barber-dashboard.membership.organization.name",
        read_only=True
    )

    client_name = serializers.SerializerMethodField()

    client_phone = serializers.CharField(
        source="client.phone",
        read_only=True
    )

    class Meta:

        model = Booking

        fields = [
            "id",
            "organization",
            "organization_name",
            "barber",
            "barber_name",
            "service",
            "service_name",
            "client_name",
            "client_phone",
            "start",
            "end",
            "price",
            "duration",
            "status",
        ]

        read_only_fields = fields

    def get_client_name(self, obj):

        return (
            obj.client.get_full_name()
            or obj.client.username
        )
