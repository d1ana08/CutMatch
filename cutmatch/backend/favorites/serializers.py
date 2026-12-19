
from urllib.parse import quote

from django.conf import settings

from rest_framework import serializers

from catalog.models import BarberProfile

from organizations.models import (
    Organization,
    Membership,
)

from .models import Favorite


class FavoriteSerializer(serializers.ModelSerializer):

    type = serializers.SerializerMethodField()
    target_id = serializers.SerializerMethodField()
    name = serializers.SerializerMethodField()
    subtitle = serializers.SerializerMethodField()
    address = serializers.SerializerMethodField()
    image_url = serializers.SerializerMethodField()

    class Meta:

        model = Favorite

        fields = [
            "id",
            "type",
            "target_id",
            "name",
            "subtitle",
            "address",
            "image_url",
            "created_at",
        ]

        read_only_fields = fields

    def get_type(self, obj):

        return (
            "barber"
            if obj.barber_id
            else "organization"
        )

    def get_target_id(self, obj):

        return obj.barber_id or obj.organization_id

    def get_name(self, obj):

        if obj.barber_id:
            return obj.barber.display_name

        return obj.organization.name

    def get_subtitle(self, obj):

        if obj.barber_id:

            return obj.barber.membership.organization.name

        return (
            "Частный мастер"
            if obj.organization.type == "private"
            else "Барбершоп"
        )

    def get_address(self, obj):

        organization = (
            obj.barber.membership.organization
            if obj.barber_id
            else obj.organization
        )

        return ", ".join(
            value
            for value in [
                organization.city,
                organization.district,
                organization.address,
            ]
            if value
        )

    def get_image_url(self, obj):

        image_path = getattr(
            obj,
            "favorite_image_path",
            None
        )

        if not image_path:
            return None

        url = (
            settings.MEDIA_URL.rstrip("/")
            + "/"
            + quote(str(image_path))
        )

        request = self.context.get("request")

        return (
            request.build_absolute_uri(url)
            if request
            else url
        )


class FavoriteTargetSerializer(serializers.Serializer):

    type = serializers.ChoiceField(
        choices=[
            "barber",
            "organization",
        ]
    )

    target_id = serializers.IntegerField(
        min_value=1,
        max_value=2**63 - 1
    )

    def validate(self, attrs):

        target_type = attrs["type"]

        target_id = attrs["target_id"]

        if target_type == "barber":

            target = BarberProfile.objects.filter(

                id=target_id,

                is_active=True,

                membership__is_active=True,

                membership__role=Membership.Role.BARBER,

                membership__user__is_active=True,

                membership__organization__status=(
                    Organization.Status.ACTIVE
                ),

            ).first()

        else:

            target = Organization.objects.filter(

                id=target_id,

                status=Organization.Status.ACTIVE,

            ).first()

        if target is None:

            raise serializers.ValidationError(
                "Объект недоступен."
            )

        attrs["target"] = target

        return attrs
