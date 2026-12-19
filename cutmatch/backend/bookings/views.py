from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db import transaction

from rest_framework import viewsets, mixins, status
from rest_framework.views import APIView
from rest_framework.decorators import action
from rest_framework.response import Response

from rest_framework.permissions import (
    AllowAny,
    IsAuthenticated,
)

from rest_framework.exceptions import (
    PermissionDenied,
    ValidationError,
)

from catalog.models import BarberProfile, Service

from organizations.models import Membership

from .models import Booking, BookingAudit

from .serializers import (
    BookingSerializer,
    CreateBookingSerializer,
    RescheduleSerializer,
    AvailabilitySerializer,
)

from .services import (
    available_times,
    cancel_booking,
    reschedule_booking,
)


class AvailabilityView(APIView):

    permission_classes = [AllowAny]

    def get(self, request, barber_id):

        serializer = AvailabilitySerializer(
            data=request.query_params
        )

        serializer.is_valid(raise_exception=True)

        barber = get_object_or_404(
            BarberProfile,
            pk=barber_id
        )

        service = get_object_or_404(
            Service,
            pk=serializer.validated_data["service"]
        )

        times = available_times(
            barber,
            service,
            serializer.validated_data["date"]
        )

        return Response({
            "available_times": times
        })


class BookingViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet
):

    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):

        if self.action == "create":
            return CreateBookingSerializer

        return BookingSerializer

    def get_queryset(self):

        user = self.request.user

        return Booking.objects.filter(
            Q(client=user)
            | Q(
                barber__membership__user=user,
                barber__membership__is_active=True
            )
            | Q(
                organization__memberships__user=user,
                organization__memberships__role=(
                    Membership.Role.OWNER
                ),
                organization__memberships__is_active=True
            )
        ).distinct()

    def create(self, request, *args, **kwargs):

        serializer = self.get_serializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        booking = serializer.save()

        return Response(
            BookingSerializer(booking).data,
            status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):

        booking = self.get_object()

        cancel_booking(request.user, booking.id)

        return Response({
            "detail": "Запись отменена."
        })

    @action(detail=True, methods=["post"])
    def reschedule(self, request, pk=None):

        booking = self.get_object()

        serializer = RescheduleSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        booking = reschedule_booking(
            request.user,
            booking.id,
            serializer.validated_data["start"]
        )

        return Response(
            BookingSerializer(booking).data
        )

    def change_status(self, request, booking, old, new):

        with transaction.atomic():

            booking = Booking.objects.select_for_update().get(
                pk=booking.pk
            )

            is_owner = Membership.objects.filter(
                organization=booking.organization,
                user=request.user,
                role=Membership.Role.OWNER,
                is_active=True
            ).exists()

            is_barber = (
                booking.barber.membership.user_id
                == request.user.id
                and booking.barber.membership.is_active
            )

            if not is_owner and not is_barber:
                raise PermissionDenied()

            if booking.start > timezone.now():
                raise ValidationError(
                    "Время записи ещё не наступило."
                )

            updated = Booking.objects.filter(
                pk=booking.pk,
                status=old
            ).update(status=new)

            if not updated:
                raise ValidationError(
                    "Недопустимое изменение статуса."
                )

            booking.status = new

            BookingAudit.objects.create(
                booking=booking,
                actor=request.user,
                action=new
            )

            return Response(
                BookingSerializer(booking).data
            )

    @action(detail=True, methods=["post"])
    def start_service(self, request, pk=None):

        return self.change_status(
            request,
            self.get_object(),
            Booking.Status.CONFIRMED,
            Booking.Status.IN_PROGRESS
        )

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):

        return self.change_status(
            request,
            self.get_object(),
            Booking.Status.IN_PROGRESS,
            Booking.Status.COMPLETED
        )

    @action(detail=True, methods=["post"])
    def no_show(self, request, pk=None):

        return self.change_status(
            request,
            self.get_object(),
            Booking.Status.CONFIRMED,
            Booking.Status.NO_SHOW
        )