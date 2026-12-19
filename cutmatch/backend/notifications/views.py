
from django.utils import timezone

from rest_framework import viewsets

from rest_framework.decorators import action

from rest_framework.permissions import IsAuthenticated

from rest_framework.response import Response

from .models import Notification

from .serializers import NotificationSerializer


class NotificationViewSet(
    viewsets.ReadOnlyModelViewSet
):

    serializer_class = NotificationSerializer

    permission_classes = [IsAuthenticated]


    def get_queryset(self):

        if not self.request.user.is_authenticated:

            return Notification.objects.none()

        queryset = Notification.objects.filter(

            recipient=self.request.user

        ).order_by(

            "-created_at",

            "-id",

        )

        unread = self.request.query_params.get(
            "unread"
        )

        notification_type = self.request.query_params.get(
            "type"
        )

        if unread == "true":

            queryset = queryset.filter(
                is_read=False
            )

        if unread == "false":

            queryset = queryset.filter(
                is_read=True
            )

        if notification_type:

            queryset = queryset.filter(
                type=notification_type
            )

        return queryset


    @action(

        detail=False,

        methods=["get"],

        url_path="unread-count"

    )
    def unread_count(self, request):

        count = Notification.objects.filter(

            recipient=request.user,

            is_read=False

        ).count()

        return Response({

            "count": count

        })


    @action(

        detail=True,

        methods=["post"],

        url_path="mark-read"

    )
    def mark_read(self, request, pk=None):

        notification = self.get_object()

        Notification.objects.filter(

            pk=notification.pk,

            recipient=request.user,

            is_read=False,

        ).update(

            is_read=True,

            read_at=timezone.now()

        )

        notification.refresh_from_db()

        return Response(
            self.get_serializer(notification).data
        )


    @action(

        detail=False,

        methods=["post"],

        url_path="mark-all-read"

    )
    def mark_all_read(self, request):

        updated = Notification.objects.filter(

            recipient=request.user,

            is_read=False

        ).update(

            is_read=True,

            read_at=timezone.now()

        )

        return Response({

            "updated": updated,

        })
