
from rest_framework.routers import DefaultRouter

from .dashboard_views import DashboardBookingViewSet


router = DefaultRouter()

router.register(
    "dashboard/bookings",
    DashboardBookingViewSet,
    basename="dashboard-bookings"
)

urlpatterns = router.urls
