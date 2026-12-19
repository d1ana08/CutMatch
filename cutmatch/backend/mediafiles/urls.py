
from rest_framework.routers import DefaultRouter

from .views import MediaImageViewSet


router = DefaultRouter()

router.register(

    "media",

    MediaImageViewSet,

    basename="media-images"

)

urlpatterns = router.urls
