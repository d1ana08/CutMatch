
from rest_framework.routers import DefaultRouter

from .team_views import TeamMemberViewSet


router = DefaultRouter()

router.register(

    "dashboard/team",

    TeamMemberViewSet,

    basename="dashboard-team"

)


urlpatterns = router.urls
