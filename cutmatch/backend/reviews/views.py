from django.db import IntegrityError, transaction

from rest_framework import viewsets, mixins
from rest_framework.exceptions import ValidationError

from rest_framework.permissions import (
    AllowAny,
    IsAuthenticated,
)

from organizations.models import Organization

from .models import Review
from .serializers import ReviewSerializer


class ReviewViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet
):

    serializer_class = ReviewSerializer

    def get_permissions(self):

        if self.action == "create":
            return [IsAuthenticated()]

        return [AllowAny()]

    def get_queryset(self):

        queryset = Review.objects.filter(
            booking__organization__status=(
                Organization.Status.ACTIVE
            )
        )

        barber = self.request.query_params.get("barber")

        if barber:

            try:
                barber = int(barber)
            except ValueError:
                raise ValidationError("Некорректный ID мастера.")

            queryset = queryset.filter(
                booking__barber_id=barber
            )

        return queryset

    def perform_create(self, serializer):

        try:
            with transaction.atomic():
                serializer.save()

        except IntegrityError:
            raise ValidationError(
                "Вы уже оставили отзыв."
            )