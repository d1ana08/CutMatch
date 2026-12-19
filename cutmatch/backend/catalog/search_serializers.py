
from rest_framework import serializers

from organizations.models import Organization

from .models import BarberProfile


class SearchBarberSerializer(serializers.ModelSerializer):

    organization_id = serializers.IntegerField(
        source="membership.organization_id",
        read_only=True
    )

    organization_name = serializers.CharField(
        source="membership.organization.name",
        read_only=True
    )

    city = serializers.CharField(
        source="membership.organization.city",
        read_only=True
    )

    district = serializers.CharField(
        source="membership.organization.district",
        read_only=True
    )

    address = serializers.CharField(
        source="membership.organization.address",
        read_only=True
    )

    rating = serializers.FloatField(
        read_only=True,
        allow_null=True
    )

    reviews_count = serializers.IntegerField(
        read_only=True
    )

    services_count = serializers.IntegerField(
        read_only=True
    )

    min_price = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True,
        allow_null=True
    )

    image_url = serializers.SerializerMethodField()

    class Meta:

        model = BarberProfile

        fields = [
            "id",
            "display_name",
            "specialization",
            "description",
            "experience",
            "organization_id",
            "organization_name",
            "city",
            "district",
            "address",
            "rating",
            "reviews_count",
            "services_count",
            "min_price",
            "image_url",
        ]

        read_only_fields = fields

    def get_image_url(self, obj):

        image_path = getattr(obj, "image_path", None)

        if not image_path:
            return None

        from django.conf import settings

        url = settings.MEDIA_URL + image_path

        request = self.context.get("request")

        return (
            request.build_absolute_uri(url)
            if request
            else url
        )


class SearchOrganizationSerializer(
    serializers.ModelSerializer
):

    rating = serializers.FloatField(
        read_only=True,
        allow_null=True
    )

    reviews_count = serializers.IntegerField(
        read_only=True
    )

    barbers_count = serializers.IntegerField(
        read_only=True
    )

    services_count = serializers.IntegerField(
        read_only=True
    )

    min_price = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True,
        allow_null=True
    )

    image_url = serializers.SerializerMethodField()

    class Meta:

        model = Organization

        fields = [
            "id",
            "name",
            "type",
            "description",
            "city",
            "district",
            "address",
            "rating",
            "reviews_count",
            "barbers_count",
            "services_count",
            "min_price",
            "image_url",
        ]

        read_only_fields = fields

    def get_image_url(self, obj):

        image_path = getattr(obj, "image_path", None)

        if not image_path:
            return None

        from django.conf import settings

        url = settings.MEDIA_URL + image_path

        request = self.context.get("request")

        return (
            request.build_absolute_uri(url)
            if request
            else url
        )
