
from django.urls import path

from rest_framework.routers import DefaultRouter

from .views import (
    AdminAccessView,
    AdminStatsView,
    AdminUserViewSet,
    AdminOrganizationViewSet,
    AdminBookingViewSet,
    AdminReviewViewSet,
)


router = DefaultRouter()

router.register(
    "platform-admin/users",
    AdminUserViewSet,
    basename="platform-admin-users"
)

router.register(
    "platform-admin/organizations",
    AdminOrganizationViewSet,
    basename="platform-admin-organizations"
)

router.register(
    "platform-admin/bookings",
    AdminBookingViewSet,
    basename="platform-admin-bookings"
)

router.register(
    "platform-admin/reviews",
    AdminReviewViewSet,
    basename="platform-admin-reviews"
)


urlpatterns = [

    path(
        "platform-admin/access/",
        AdminAccessView.as_view()
    ),

    path(
        "platform-admin/stats/",
        AdminStatsView.as_view()
    ),

] + router.urls
