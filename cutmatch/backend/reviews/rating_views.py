
from django.db.models import Avg, Count, Q

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import (
    AllowAny,
    IsAuthenticated,
)
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError

from bookings.models import Booking
from catalog.models import BarberProfile

from organizations.models import (
    Organization,
    Membership,
)

from .models import Review

from .rating_serializers import (
    PublicReviewSerializer,
    CreateRatingReviewSerializer,
)


def public_reviews():

    return Review.objects.filter(

        booking__status=Booking.Status.COMPLETED,

        booking__barber__membership__organization__status=(
            Organization.Status.ACTIVE
        )

    )


def rating_summary(queryset):

    data = queryset.aggregate(

        average=Avg("rating"),

        count=Count("id")

    )

    distribution = {

        str(star): 0

        for star in range(1, 6)

    }

    for item in queryset.values(
        "rating"
    ).annotate(
        total=Count("id")
    ):

        distribution[str(item["rating"])] = (
            item["total"]
        )

    return {

        "average": (
            round(float(data["average"]), 2)
            if data["average"] is not None
            else None
        ),

        "count": data["count"],

        "distribution": distribution,

    }


class RatingViewSet(viewsets.GenericViewSet):

    serializer_class = PublicReviewSerializer

    permission_classes = [AllowAny]

    def get_queryset(self):

        return public_reviews().select_related(

            "booking__client",

            "booking__barber",

            "booking__barber__membership__organization",

        ).order_by("-created_at", "-id")


    def list(self, request):

        queryset = self.get_queryset()

        barber = request.query_params.get("barber")

        organization = request.query_params.get(
            "organization"
        )

        rating = request.query_params.get("rating")

        if barber:

            if not barber.isdigit():

                raise ValidationError(
                    "Некорректный ID мастера."
                )

            queryset = queryset.filter(
                booking__barber_id=int(barber)
            )

        if organization:

            if not organization.isdigit():

                raise ValidationError(
                    "Некорректный ID организации."
                )

            queryset = queryset.filter(

                booking__barber__membership__organization_id=(
                    int(organization)
                )

            )

        if rating:

            if rating not in ["1", "2", "3", "4", "5"]:

                raise ValidationError(
                    "Оценка должна быть от 1 до 5."
                )

            queryset = queryset.filter(
                rating=int(rating)
            )

        page = self.paginate_queryset(queryset)

        if page is not None:

            serializer = PublicReviewSerializer(
                page,
                many=True
            )

            return self.get_paginated_response(
                serializer.data
            )

        return Response(
            PublicReviewSerializer(
                queryset,
                many=True
            ).data
        )


    @action(
        detail=False,
        methods=["post"],
        permission_classes=[IsAuthenticated]
    )
    def submit(self, request):

        serializer = CreateRatingReviewSerializer(

            data=request.data,

            context={"request": request}

        )

        serializer.is_valid(
            raise_exception=True
        )

        review = serializer.save()

        return Response(

            PublicReviewSerializer(review).data,

            status=status.HTTP_201_CREATED

        )


    @action(
        detail=False,
        methods=["get"],
        permission_classes=[IsAuthenticated],
        url_path="my-reviewed"
    )
    def my_reviewed(self, request):

        queryset = Review.objects.filter(

            booking__client=request.user

        ).values_list(

            "booking_id",
            flat=True

        )

        return Response({

            "booking_ids": list(queryset)

        })


    @action(
        detail=False,
        methods=["get"],
        url_path=r"barber/(?P<barber_id>[0-9]+)"
    )
    def barber_rating(self, request, barber_id=None):

        queryset = public_reviews().filter(

            booking__barber_id=int(barber_id)

        )

        return Response(
            rating_summary(queryset)
        )


    @action(
        detail=False,
        methods=["get"],
        url_path=r"organization/(?P<organization_id>[0-9]+)"
    )
    def organization_rating(
        self,
        request,
        organization_id=None
    ):

        queryset = public_reviews().filter(

            booking__barber__membership__organization_id=(
                int(organization_id)
            )

        )

        return Response(
            rating_summary(queryset)
        )


    @action(
        detail=False,
        methods=["get"],
        url_path="barber-rankings"
    )
    def barber_rankings(self, request):

        reviews = public_reviews()

        barber_ids = BarberProfile.objects.filter(

            membership__organization__status=(
                Organization.Status.ACTIVE
            ),

            membership__role=Membership.Role.BARBER,

            membership__is_active=True,

            membership__user__is_active=True,

            is_active=True,

        ).values_list("id", flat=True)

        queryset = reviews.filter(

            booking__barber_id__in=barber_ids

        ).values(

            "booking__barber_id"

        ).annotate(

            average=Avg("rating"),

            count=Count("id")

        ).order_by(

            "-average",
            "-count",
            "booking__barber_id"

        )

        return Response([

            {

                "barber": item["booking__barber_id"],

                "average": round(
                    float(item["average"]),
                    2
                ),

                "count": item["count"],

            }

            for item in queryset

        ])
