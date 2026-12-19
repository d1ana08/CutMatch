from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    BookingViewSet,
    AvailabilityView,
)


router = DefaultRouter()

router.register(
    "bookings",
    BookingViewSet,
    basename="bookings"
)


urlpatterns = [
    path(
        "barbers/<int:barber_id>/availability/",
        AvailabilityView.as_view(),
        name="availability"
    ),
] + router.urls