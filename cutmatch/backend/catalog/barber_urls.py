
from rest_framework.routers import DefaultRouter

from .barber_views import (
    PersonalBarberViewSet,
    PersonalBookingViewSet,
    PersonalServiceViewSet,
    PersonalScheduleViewSet,
    PersonalTimeOffViewSet,
)


router = DefaultRouter()

router.register(
    "barber-dashboard/profiles",
    PersonalBarberViewSet,
    basename="personal-barber-dashboard-profiles"
)

router.register(
    "barber-dashboard/bookings",
    PersonalBookingViewSet,
    basename="personal-barber-dashboard-bookings"
)

router.register(
    "barber-dashboard/services",
    PersonalServiceViewSet,
    basename="personal-barber-dashboard-services"
)

router.register(
    "barber-dashboard/schedules",
    PersonalScheduleViewSet,
    basename="personal-barber-dashboard-schedules"
)

router.register(
    "barber-dashboard/time-offs",
    PersonalTimeOffViewSet,
    basename="personal-barber-dashboard-time-offs"
)


urlpatterns = router.urls
