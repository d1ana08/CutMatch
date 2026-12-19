
from rest_framework.routers import DefaultRouter

from .dashboard_views import (
    DashboardScheduleViewSet,
    DashboardTimeOffViewSet,
)


router = DefaultRouter()

router.register(
    "dashboard/schedules",
    DashboardScheduleViewSet,
    basename="dashboard-schedules"
)

router.register(
    "dashboard/time-offs",
    DashboardTimeOffViewSet,
    basename="dashboard-time-offs"
)


urlpatterns = router.urls
