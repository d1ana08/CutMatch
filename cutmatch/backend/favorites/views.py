
from django.db.models import (
    Q,
    OuterRef,
    Subquery,
    CharField,
)

from django.db.models.functions import Coalesce

from rest_framework import viewsets, status

from rest_framework.decorators import action

from rest_framework.permissions import IsAuthenticated

from rest_framework.response import Response

from rest_framework.exceptions import ValidationError

from organizations.models import (
    Organization,
    Membership,
)

from mediafiles.models import MediaImage

from .models import Favorite

from .serializers import (
    FavoriteSerializer,
    FavoriteTargetSerializer,
)


class FavoriteViewSet(viewsets.ReadOnlyModelViewSet):

    serializer_class = FavoriteSerializer

    permission_classes = [IsAuthenticated]

    def all_user_favorites(self):

        if not self.request.user.is_authenticated:

            return Favorite.objects.none()

        return Favorite.objects.filter(
            user=self.request.user
        )

    def public_favorites(self):

        return self.all_user_favorites().filter(

            Q(
                barber__isnull=False,

                barber__is_active=True,

                barber__membership__is_active=True,

                barber__membership__role=(
                    Membership.Role.BARBER
                ),

                barber__membership__user__is_active=True,

                barber__membership__organization__status=(
                    Organization.Status.ACTIVE
                ),
            )

            |

            Q(
                organization__isnull=False,

                organization__status=(
                    Organization.Status.ACTIVE
                ),
            )
        )

    def optimized_queryset(self):

        barber_photo = MediaImage.objects.filter(

            barber_id=OuterRef("barber_id"),

            kind=MediaImage.Kind.BARBER_PHOTO,

        ).order_by(
            "-created_at",
            "-id"
        ).values("image")[:1]


        organization_logo = MediaImage.objects.filter(

            organization_id=OuterRef(
                "organization_id"
            ),

            kind=MediaImage.Kind.ORGANIZATION_LOGO,

        ).order_by(
            "-created_at",
            "-id"
        ).values("image")[:1]


        return self.public_favorites().select_related(

            "barber",

            "barber__membership__organization",

            "organization",

        ).annotate(

            favorite_image_path=Coalesce(

                Subquery(
                    barber_photo,
                    output_field=CharField()
                ),

                Subquery(
                    organization_logo,
                    output_field=CharField()
                ),

                output_field=CharField(),

            )

        ).order_by(
            "-created_at",
            "-id"
        )

    def get_queryset(self):

        queryset = self.optimized_queryset()

        target_type = self.request.query_params.get(
            "type"
        )

        if target_type == "barber":

            queryset = queryset.filter(
                barber__isnull=False
            )

        elif target_type == "organization":

            queryset = queryset.filter(
                organization__isnull=False
            )

        elif target_type:

            raise ValidationError(
                "Некорректный тип избранного."
            )

        return queryset

    def create(self, request):

        serializer = FavoriteTargetSerializer(
            data=request.data
        )

        serializer.is_valid(
            raise_exception=True
        )

        data = serializer.validated_data

        lookup = {
            "user": request.user
        }

        if data["type"] == "barber":

            lookup["barber"] = data["target"]

        else:

            lookup["organization"] = data["target"]

        favorite, created = Favorite.objects.get_or_create(
            **lookup
        )

        favorite = self.optimized_queryset().filter(
            pk=favorite.pk
        ).first()

        if favorite is None:

            raise ValidationError(
                "Объект больше недоступен."
            )

        return Response(

            self.get_serializer(favorite).data,

            status=(
                status.HTTP_201_CREATED
                if created
                else status.HTTP_200_OK
            ),
        )

    def destroy(self, request, pk=None):

        self.all_user_favorites().filter(
            pk=pk
        ).delete()

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )

    @action(
        detail=False,
        methods=["get"]
    )
    def ids(self, request):

        rows = list(

            self.public_favorites().values(

                "id",

                "barber_id",

                "organization_id",

            )

        )

        return Response({

            "barbers": [

                {
                    "favorite_id": row["id"],

                    "target_id": row["barber_id"],
                }

                for row in rows

                if row["barber_id"]
            ],

            "organizations": [

                {
                    "favorite_id": row["id"],

                    "target_id": row["organization_id"],
                }

                for row in rows

                if row["organization_id"]
            ],
        })
