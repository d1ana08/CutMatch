from rest_framework.routers import DefaultRouter

from .views import (
    OrganizationViewSet,
    MyOrganizationViewSet,
    MyMembershipViewSet,
)


router = DefaultRouter()

router.register(
    "organizations",
    OrganizationViewSet,
    basename="organizations"
)

router.register(
    "my-organizations",
    MyOrganizationViewSet,
    basename="my-organizations"
)

router.register(
    "my-memberships",
    MyMembershipViewSet,
    basename="my-memberships"
)

urlpatterns = router.urls