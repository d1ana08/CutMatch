
from rest_framework import serializers

from catalog.models import BarberProfile

from organizations.models import (
    Organization,
    Membership,
)

from .models import MediaImage


class MediaImageSerializer(serializers.ModelSerializer):

    image_url = serializers.SerializerMethodField()

    class Meta:

        model = MediaImage

        fields = [
            "id",
            "kind",
            "barber",
            "organization",
            "caption",
            "image_url",
            "created_at",
        ]

        read_only_fields = fields

    def get_image_url(self, obj):

        if not obj.image:

            return None

        request = self.context.get("request")

        if request:

            return request.build_absolute_uri(
                obj.image.url
            )

        return obj.image.url


class MediaUploadSerializer(serializers.Serializer):

    kind = serializers.ChoiceField(
        choices=MediaImage.Kind.choices
    )

    image = serializers.FileField()

    barber = serializers.PrimaryKeyRelatedField(
        queryset=BarberProfile.objects.all(),
        required=False
    )

    organization = serializers.PrimaryKeyRelatedField(
        queryset=Organization.objects.all(),
        required=False
    )

    caption = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=255
    )

    def validate(self, attrs):

        user = self.context["request"].user

        kind = attrs["kind"]

        barber = attrs.get("barber")

        organization = attrs.get("organization")

        if kind == MediaImage.Kind.AVATAR:

            if barber or organization:

                raise serializers.ValidationError(
                    "Для аватара не требуется организация или мастер."
                )

        elif kind in [

            MediaImage.Kind.BARBER_PHOTO,

            MediaImage.Kind.PORTFOLIO,

        ]:

            if not barber or organization:

                raise serializers.ValidationError(
                    "Необходимо указать профиль мастера."
                )

            membership = barber.membership

            if (

                membership.user_id != user.id

                or not membership.is_active

                or not barber.is_active

                or membership.role != Membership.Role.BARBER

                or membership.organization.status == Organization.Status.BLOCKED

            ):

                raise serializers.ValidationError(
                    "Профиль мастера недоступен."
                )

        elif kind == MediaImage.Kind.ORGANIZATION_LOGO:

            if not organization or barber:

                raise serializers.ValidationError(
                    "Необходимо указать организацию."
                )

            is_owner = Membership.objects.filter(

                user=user,

                organization=organization,

                role=Membership.Role.OWNER,

                is_active=True,

            ).exists()

            if (

                not is_owner

                or organization.status == Organization.Status.BLOCKED

            ):

                raise serializers.ValidationError(
                    "Организация недоступна."
                )

        return attrs
