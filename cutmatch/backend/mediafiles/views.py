
from django.db import transaction
from django.db.models import Q

from rest_framework import viewsets, status

from rest_framework.decorators import action

from rest_framework.permissions import (
    AllowAny,
    IsAuthenticated,
)

from rest_framework.parsers import (
    MultiPartParser,
    FormParser,
)

from rest_framework.response import Response

from rest_framework.exceptions import ValidationError

from organizations.models import (
    Membership,
    Organization,
)

from .models import MediaImage

from .serializers import (
    MediaImageSerializer,
    MediaUploadSerializer,
)

from .services import process_image


class MediaImageViewSet(viewsets.ReadOnlyModelViewSet):

    serializer_class = MediaImageSerializer

    permission_classes = [IsAuthenticated]


    def get_queryset(self):

        user = self.request.user

        if not user.is_authenticated:

            return MediaImage.objects.none()

        queryset = MediaImage.objects.filter(

            Q(
                uploaded_by=user,
                kind=MediaImage.Kind.AVATAR
            )

            | Q(

                barber__membership__user=user,

                barber__membership__role=Membership.Role.BARBER,

                barber__membership__is_active=True,

                barber__is_active=True,

                barber__membership__organization__status__in=[
                    "active", "pending"
                ],

            )

            | Q(

                organization__in=Membership.objects.filter(

                    user=user,

                    role=Membership.Role.OWNER,

                    is_active=True,

                    organization__status__in=[
                        "active", "pending"
                    ],

                ).values("organization_id")

            )

        ).distinct().order_by("-created_at", "-id")

        kind = self.request.query_params.get("kind")

        if kind:

            queryset = queryset.filter(
                kind=kind
            )

        return queryset


    @action(

        detail=False,

        methods=["post"],

        parser_classes=[
            MultiPartParser,
            FormParser,
        ],

    )
    def upload(self, request):

        serializer = MediaUploadSerializer(

            data=request.data,

            context={"request": request}

        )

        serializer.is_valid(
            raise_exception=True
        )

        data = serializer.validated_data

        kind = data["kind"]

        barber = data.get("barber")

        organization = data.get("organization")

        processed_image = process_image(

            data["image"],

            kind

        )

        with transaction.atomic():

            if kind == MediaImage.Kind.AVATAR:

                lookup = {

                    "uploaded_by": request.user,

                    "kind": kind,

                }

            elif kind == MediaImage.Kind.BARBER_PHOTO:

                lookup = {

                    "barber": barber,

                    "kind": kind,

                }

            elif kind == MediaImage.Kind.ORGANIZATION_LOGO:

                lookup = {

                    "organization": organization,

                    "kind": kind,

                }

            else:

                lookup = None

            if kind == MediaImage.Kind.PORTFOLIO:

                total = MediaImage.objects.filter(

                    barber=barber,

                    kind=kind

                ).count()

                if total >= 20:

                    raise ValidationError(
                        "В портфолио можно загрузить до 20 фотографий."
                    )

            existing = None

            if lookup:

                existing = MediaImage.objects.select_for_update().filter(
                    **lookup
                ).first()

            if existing:

                old_name = existing.image.name

                storage = existing.image.storage

                existing.image = processed_image

                existing.caption = data.get(
                    "caption", ""
                )

                existing.uploaded_by = request.user

                existing.save()

                if old_name:

                    transaction.on_commit(

                        lambda: storage.delete(old_name)

                    )

                image = existing

            else:

                image = MediaImage.objects.create(

                    uploaded_by=request.user,

                    kind=kind,

                    image=processed_image,

                    barber=barber,

                    organization=organization,

                    caption=data.get("caption", ""),

                )

        return Response(

            self.get_serializer(image).data,

            status=status.HTTP_201_CREATED

        )


    @action(detail=True, methods=["post"])
    @transaction.atomic
    def remove(self, request, pk=None):

        image = self.get_object()

        storage = image.image.storage

        name = image.image.name

        image.delete()

        if name:

            transaction.on_commit(
                lambda: storage.delete(name)
            )

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )


    @action(

        detail=False,

        methods=["get"],

        permission_classes=[AllowAny],

        url_path=r"barber/(?P<barber_id>[0-9]+)"

    )
    def barber_images(self, request, barber_id=None):

        queryset = MediaImage.objects.filter(

            barber_id=int(barber_id),

            kind__in=[

                MediaImage.Kind.BARBER_PHOTO,

                MediaImage.Kind.PORTFOLIO,

            ],

            barber__is_active=True,

            barber__membership__is_active=True,

            barber__membership__role=Membership.Role.BARBER,

            barber__membership__user__is_active=True,

            barber__membership__organization__status=(
                Organization.Status.ACTIVE
            ),

        )

        return Response(

            self.get_serializer(

                queryset,

                many=True

            ).data

        )


    @action(

        detail=False,

        methods=["get"],

        permission_classes=[AllowAny],

        url_path=r"organization/(?P<organization_id>[0-9]+)"

    )
    def organization_images(

        self,

        request,

        organization_id=None

    ):

        queryset = MediaImage.objects.filter(

            organization_id=int(organization_id),

            kind=MediaImage.Kind.ORGANIZATION_LOGO,

            organization__status=Organization.Status.ACTIVE,

        )

        return Response(

            self.get_serializer(

                queryset,

                many=True

            ).data

        )
