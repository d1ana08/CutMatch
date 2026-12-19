
from django.db import transaction, IntegrityError

from rest_framework import serializers

from bookings.models import Booking

from .models import Review


class PublicReviewSerializer(serializers.ModelSerializer):

    author_name = serializers.SerializerMethodField()

    barber_name = serializers.CharField(
        source="booking.barber.display_name",
        read_only=True
    )

    barber = serializers.IntegerField(
        source="booking.barber_id",
        read_only=True
    )

    organization = serializers.IntegerField(
        source="booking.barber.membership.organization_id",
        read_only=True
    )

    class Meta:

        model = Review

        fields = [
            "id",
            "author_name",
            "barber",
            "barber_name",
            "organization",
            "rating",
            "comment",
            "created_at",
        ]

        read_only_fields = fields

    def get_author_name(self, obj):

        user = obj.booking.client

        if user.first_name:

            return user.first_name

        return user.username


class CreateRatingReviewSerializer(
    serializers.ModelSerializer
):

    rating = serializers.IntegerField(
        min_value=1,
        max_value=5
    )

    comment = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=2000
    )

    class Meta:

        model = Review

        fields = [
            "booking",
            "rating",
            "comment",
        ]

    def validate_booking(self, booking):

        user = self.context["request"].user

        if booking.client_id != user.id:

            raise serializers.ValidationError(
                "Запись недоступна."
            )

        if booking.status != Booking.Status.COMPLETED:

            raise serializers.ValidationError(
                "Отзыв можно оставить только "
                "после завершения услуги."
            )

        if Review.objects.filter(
            booking=booking
        ).exists():

            raise serializers.ValidationError(
                "Вы уже оставили отзыв."
            )

        return booking

    def create(self, validated_data):

        try:

            with transaction.atomic():

                booking = Booking.objects.select_for_update().get(
                    pk=validated_data["booking"].pk
                )

                if booking.status != Booking.Status.COMPLETED:

                    raise serializers.ValidationError(
                        "Услуга ещё не завершена."
                    )

                validated_data["booking"] = booking

                return Review.objects.create(
                    **validated_data
                )

        except IntegrityError:

            raise serializers.ValidationError(
                "Отзыв уже существует "
                "или не может быть сохранён."
            )
