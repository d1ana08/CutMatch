from rest_framework import serializers

from bookings.models import Booking

from .models import Review


class ReviewSerializer(serializers.ModelSerializer):

    author = serializers.CharField(
        source="booking.client.username",
        read_only=True
    )

    barber = serializers.UUIDField(
        source="booking.barber_id",
        read_only=True
    )

    class Meta:
        model = Review

        fields = [
            "id",
            "booking",
            "author",
            "barber",
            "rating",
            "comment",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "author",
            "barber",
            "created_at",
        ]

        extra_kwargs = {
            "booking": {"write_only": True}
        }

    def validate_booking(self, booking):

        user = self.context["request"].user

        if booking.client_id != user.id:
            raise serializers.ValidationError(
                "Запись не найдена."
            )

        if booking.status != Booking.Status.COMPLETED:
            raise serializers.ValidationError(
                "Услуга ещё не завершена."
            )

        return booking