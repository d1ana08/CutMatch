
from rest_framework.routers import DefaultRouter

from .views import InvitationViewSet


router = DefaultRouter()

router.register(
    "invitations",
    InvitationViewSet,
    basename="invitations"
)


urlpatterns = router.urls
