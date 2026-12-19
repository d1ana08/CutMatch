
from django.contrib.auth import get_user_model

from rest_framework import serializers

from organizations.models import Organization

from bookings.models import Booking

from reviews.models import Review


User = get_user_model()


class AdminUserSerializer(serializers.ModelSerializer):

    class Meta:

        model = User

        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "phone",
            "is_active",
            "is_staff",
            "is_superuser",
            "date_joined",
        ]

        read_only_fields = fields


class AdminOrganizationSerializer(
    serializers.ModelSerializer
):

    barbers_count = serializers.IntegerField(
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
            "status",
            "barbers_count",
        ]

        read_only_fields = fields


class AdminBookingSerializer(
    serializers.ModelSerializer
):

    client_name = serializers.SerializerMethodField()

    barber_name = serializers.CharField(
        source="barber.display_name",
        read_only=True
    )

    service_name = serializers.CharField(
        source="service.name",
        read_only=True
    )

    organization_name = serializers.CharField(
        source="barber.membership.organization.name",
        read_only=True
    )

    class Meta:

        model = Booking

        fields = [
            "id",
            "client_name",
            "barber_name",
            "service_name",
            "organization_name",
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


class AdminReviewSerializer(
    serializers.ModelSerializer
):

    client_name = serializers.SerializerMethodField()

    barber_name = serializers.CharField(
        source="booking.barber.display_name",
        read_only=True
    )

    organization_name = serializers.CharField(
        source="booking.barber.membership.organization.name",
        read_only=True
    )

    class Meta:

        model = Review

        fields = [
            "id",
            "booking",
            "client_name",
            "barber_name",
            "organization_name",
            "rating",
            "comment",
            "created_at",
        ]

        read_only_fields = fields

    def get_client_name(self, obj):

        return (
            obj.booking.client.get_full_name()
            or obj.booking.client.username
        )
