
from django.urls import path

from .availability_views import AvailabilitySearchView


urlpatterns = [

    path(

        "search/availability/",

        AvailabilitySearchView.as_view(),

        name="search-availability"

    ),

]
