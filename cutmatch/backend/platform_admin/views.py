
from django.contrib.auth import get_user_model

from django.db import transaction

from django.db.models import (
    Avg,
    Sum,
    Count,
    OuterRef,
    Subquery,
    IntegerField,
    Value,
)

from django.db.models.functions import Coalesce

from rest_framework import viewsets, filters

from rest_framework.views import APIView

from rest_framework.decorators import action

from rest_framework.response import Response

from rest_framework.exceptions import ValidationError

from organizations.models import (
    Organization,
    Membership,
)

from catalog.models import BarberProfile, Service

from bookings.models import Booking

from reviews.models import Review

from .permissions import IsSuperAdmin

from .serializers import (
    AdminUserSerializer,
    AdminOrganizationSerializer,
    AdminBookingSerializer,
    AdminReviewSerializer,
)


User = get_user_model()


class AdminAccessView(APIView):

    permission_classes = [IsSuperAdmin]

    def get(self, request):

        return Response({

            "id": request.user.id,

            "username": request.user.username,

            "is_superuser": True,

        })


class AdminStatsView(APIView):

    permission_classes = [IsSuperAdmin]

    def get(self, request):

        completed_bookings = Booking.objects.filter(
            status="completed"
        )

        completed_amount = (
            completed_bookings.aggregate(
                total=Sum("price")
            )["total"] or 0
        )

        average_rating = Review.objects.aggregate(
            average=Avg("rating")
        )["average"]

        return Response({

            "users": User.objects.count(),

            "active_users": User.objects.filter(
                is_active=True
            ).count(),

            "organizations": Organization.objects.count(),

            "pending_organizations": Organization.objects.filter(
                status="pending"
            ).count(),

            "active_organizations": Organization.objects.filter(
                status="active"
            ).count(),

            "blocked_organizations": Organization.objects.filter(
                status="blocked"
            ).count(),

            "barbers": BarberProfile.objects.count(),

            "active_barbers": BarberProfile.objects.filter(

                is_active=True,

                membership__role=Membership.Role.BARBER,

                membership__is_active=True,

                membership__user__is_active=True,

                membership__organization__status="active",

            ).count(),

            "services": Service.objects.count(),

            "bookings": Booking.objects.count(),

            "confirmed_bookings": Booking.objects.filter(
                status="confirmed"
            ).count(),

            "completed_bookings": completed_bookings.count(),

            "cancelled_bookings": Booking.objects.filter(
                status="cancelled"
            ).count(),

            "completed_amount": str(completed_amount),

            "reviews": Review.objects.count(),

            "average_rating": (

                round(float(average_rating), 2)

                if average_rating is not None

                else None

            ),

        })


class AdminUserViewSet(
    viewsets.ReadOnlyModelViewSet
):

    serializer_class = AdminUserSerializer

    permission_classes = [IsSuperAdmin]

    queryset = User.objects.all().order_by("-id")

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "username",
        "email",
        "first_name",
        "last_name",
        "phone",
    ]

    ordering_fields = [
        "id",
        "username",
        "date_joined",
    ]


class AdminOrganizationViewSet(
    viewsets.ReadOnlyModelViewSet
):

    serializer_class = AdminOrganizationSerializer

    permission_classes = [IsSuperAdmin]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "name",
        "city",
        "address",
        "phone",
    ]

    ordering_fields = [
        "id",
        "name",
        "status",
    ]

    def get_queryset(self):

        barber_counts = BarberProfile.objects.filter(

            membership__organization_id=OuterRef("pk"),

        ).order_by().values(

            "membership__organization_id"

        ).annotate(

            total=Count("id")

        ).values("total")

        queryset = Organization.objects.annotate(

            barbers_count=Coalesce(

                Subquery(
                    barber_counts,
                    output_field=IntegerField()
                ),

                Value(0)

            )

        ).order_by("-id")

        organization_status = (
            self.request.query_params.get("status")
        )

        if organization_status:

            queryset = queryset.filter(
                status=organization_status
            )

        return queryset


    def update_status(self, organization, new_status):

        organization.status = new_status

        organization.save(
            update_fields=["status"]
        )

        return Response(
            self.get_serializer(organization).data
        )


    @action(detail=True, methods=["post"])
    @transaction.atomic
    def approve(self, request, pk=None):

        organization = self.get_object()

        if organization.status != Organization.Status.PENDING:

            raise ValidationError(
                "Одобрить можно только ожидающую заявку."
            )

        return self.update_status(

            organization,

            Organization.Status.ACTIVE

        )


    @action(detail=True, methods=["post"])
    @transaction.atomic
    def block(self, request, pk=None):

        organization = self.get_object()

        active_bookings = Booking.objects.filter(

            barber__membership__organization=organization,

            status__in=[
                "confirmed",
                "in_progress",
            ],

        ).exists()

        if active_bookings:

            raise ValidationError(
                "У организации есть активные записи. "
                "Сначала необходимо обработать их."
            )

        return self.update_status(

            organization,

            Organization.Status.BLOCKED

        )


    @action(detail=True, methods=["post"])
    @transaction.atomic
    def restore(self, request, pk=None):

        organization = self.get_object()

        if organization.status != Organization.Status.BLOCKED:

            raise ValidationError(
                "Организация не заблокирована."
            )

        return self.update_status(

            organization,

            Organization.Status.PENDING

        )


class AdminBookingViewSet(
    viewsets.ReadOnlyModelViewSet
):

    serializer_class = AdminBookingSerializer

    permission_classes = [IsSuperAdmin]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "client__username",
        "client__first_name",
        "client__last_name",
        "barber__display_name",
        "service__name",
        "barber__membership__organization__name",
    ]

    ordering_fields = [
        "id",
        "start",
        "price",
    ]

    def get_queryset(self):

        queryset = Booking.objects.select_related(

            "client",

            "barber",

            "service",

            "barber__membership__organization",

        ).order_by("-start", "-id")

        booking_status = self.request.query_params.get(
            "status"
        )

        if booking_status:

            queryset = queryset.filter(
                status=booking_status
            )

        return queryset


class AdminReviewViewSet(
    viewsets.ReadOnlyModelViewSet
):

    serializer_class = AdminReviewSerializer

    permission_classes = [IsSuperAdmin]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "comment",
        "booking__client__username",
        "booking__barber__display_name",
    ]

    ordering_fields = [
        "id",
        "rating",
        "created_at",
    ]

    def get_queryset(self):

        queryset = Review.objects.select_related(

            "booking__client",

            "booking__barber",

            "booking__barber__membership__organization",

        ).order_by("-id")

        rating = self.request.query_params.get(
            "rating"
        )

        if rating:

            if rating not in ["1", "2", "3", "4", "5"]:

                raise ValidationError(
                    "Оценка должна быть от 1 до 5."
                )

            queryset = queryset.filter(
                rating=int(rating)
            )

        return queryset
