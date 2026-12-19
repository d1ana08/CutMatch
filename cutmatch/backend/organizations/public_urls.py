
from rest_framework.routers import DefaultRouter

from .public_views import PublicOrganizationViewSet


router = DefaultRouter()

router.register(
    "public/organizations",
    PublicOrganizationViewSet,
    basename="public-organizations"
)

urlpatterns = router.urls
