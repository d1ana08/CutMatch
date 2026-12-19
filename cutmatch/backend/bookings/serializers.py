from rest_framework import serializers

from catalog.models import BarberProfile, Service

from .models import Booking
from .services import create_booking


class BookingSerializer(serializers.ModelSerializer):

    barber_name = serializers.CharField(
        source="barber-dashboard.display_name",
        read_only=True
    )

    service_name = serializers.CharField(
        source="service.name",
        read_only=True
    )

    class Meta:
        model = Booking

        fields = [
            "id",
            "barber",
            "barber_name",
            "service",
            "service_name",
            "start",
            "end",
            "price",
            "duration",
            "status",
        ]

        read_only_fields = fields


class CreateBookingSerializer(serializers.Serializer):

    barber = serializers.PrimaryKeyRelatedField(
        queryset=BarberProfile.objects.all()
    )

    service = serializers.PrimaryKeyRelatedField(
        queryset=Service.objects.all()
    )

    start = serializers.DateTimeField()

    def create(self, validated_data):

        return create_booking(
            user=self.context["request"].user,
            **validated_data
        )


class RescheduleSerializer(serializers.Serializer):

    start = serializers.DateTimeField()


class AvailabilitySerializer(serializers.Serializer):

    service = serializers.UUIDField()

    date = serializers.DateField()