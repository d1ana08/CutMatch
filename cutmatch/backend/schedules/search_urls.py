
from django.urls import path

from .search_views import AvailabilitySearchView


urlpatterns = [

    path(

        "search/availability/",

        AvailabilitySearchView.as_view(),

        name="availability-search"

    ),

]
