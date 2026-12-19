
from django.contrib import admin

from django.conf import settings

from django.conf.urls.static import static

from django.urls import path, include

from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
    SpectacularRedocView,
)


urlpatterns = [

    path("admin/", admin.site.urls),

    path("api/v1/auth/", include("users.urls")),

    path("api/v1/auth/", include("users.account_urls")),

    path("api/v1/", include("organizations.urls")),

    path("api/v1/", include("catalog.urls")),

    path("api/v1/", include("bookings.urls")),

    path("api/v1/", include("reviews.urls")),

    path("api/v1/", include("schedules.dashboard_urls")),

    path("api/v1/", include("bookings.dashboard_urls")),

    path("api/v1/", include("invitations.urls")),

    path("api/v1/", include("catalog.barber_urls")),

    path("api/v1/", include("organizations.public_urls")),

    path("api/v1/", include("reviews.rating_urls")),

    path("api/v1/", include("organizations.team_urls")),

    path("api/v1/", include("platform_admin.urls")),

    path("api/v1/", include("notifications.urls")),

    path("api/v1/", include("mediafiles.urls")),

    path("api/v1/", include("catalog.search_urls")),

    path("api/v1/", include("catalog.availability_urls")),

    path("api/v1/", include("favorites.urls")),

    path("api/v1/", include("organizations.analytics_urls")),

    path(
        "api/schema/",
        SpectacularAPIView.as_view(),
        name="schema"
    ),

    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(
            url_name="schema"
        ),
        name="swagger-ui"
    ),

    path(
        "api/redoc/",
        SpectacularRedocView.as_view(
            url_name="schema"
        ),
        name="redoc"
    ),

]


if settings.DEBUG:

    urlpatterns += static(

        settings.MEDIA_URL,

        document_root=settings.MEDIA_ROOT

    )
