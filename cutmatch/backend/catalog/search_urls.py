
from rest_framework.routers import DefaultRouter

from .search_views import (
    BarberSearchViewSet,
    OrganizationSearchViewSet,
)


router = DefaultRouter()

router.register(

    "search/barbers",

    BarberSearchViewSet,

    basename="search-barbers"

)

router.register(

    "search/organizations",

    OrganizationSearchViewSet,

    basename="search-organizations"

)


urlpatterns = router.urls
