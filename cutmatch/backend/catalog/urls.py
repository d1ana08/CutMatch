
from rest_framework.routers import DefaultRouter

from .views import (
    BarberViewSet,
    ServiceViewSet,
)

from .dashboard_views import (
    DashboardBarberViewSet,
    DashboardServiceViewSet,
    DashboardBarberServiceViewSet,
)


router = DefaultRouter()

# Публичный каталог

router.register(
    "barbers",
    BarberViewSet,
    basename="barbers"
)

router.register(
    "services",
    ServiceViewSet,
    basename="services"
)

# Панель управления

router.register(
    "dashboard/barbers",
    DashboardBarberViewSet,
    basename="dashboard-barbers"
)

router.register(
    "dashboard/services",
    DashboardServiceViewSet,
    basename="dashboard-services"
)

router.register(
    "dashboard/barber-dashboard-services",
    DashboardBarberServiceViewSet,
    basename="dashboard-barber-dashboard-services"
)


urlpatterns = router.urls
