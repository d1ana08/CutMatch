
from django.urls import path

from .analytics_views import BusinessAnalyticsView

from .export_views import ReportExportView


urlpatterns = [

    path(

        "dashboard/analytics/",

        BusinessAnalyticsView.as_view(),

        name="business-analytics",

    ),

    path(

        "dashboard/analytics/export/",

        ReportExportView.as_view(),

        name="business-analytics-export",

    ),

]
