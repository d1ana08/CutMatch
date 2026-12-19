import uuid

from django.db import transaction
from django.utils.text import slugify
from rest_framework import serializers

from .models import Organization, Membership


class OrganizationSerializer(serializers.ModelSerializer):

    class Meta:
        model = Organization

        fields = [
            "id",
            "name",
            "slug",
            "type",
            "description",
            "city",
            "district",
            "address",
            "phone",
            "status",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "slug",
            "status",
            "created_at",
        ]

    @transaction.atomic
    def create(self, validated_data):
        user = self.context["request"].user

        name = validated_data["name"]

        slug = slugify(name)[:140] or "barber"

        organization = Organization.objects.create(
            slug=f"{slug}-{uuid.uuid4().hex}",
            **validated_data
        )

        Membership.objects.create(
            user=user,
            organization=organization,
            role=Membership.Role.OWNER
        )

        if organization.type == Organization.Type.PRIVATE:
            Membership.objects.create(
                user=user,
                organization=organization,
                role=Membership.Role.BARBER
            )

        return organization


class MembershipSerializer(serializers.ModelSerializer):

    class Meta:
        model = Membership

        fields = [
            "id",
            "user",
            "organization",
            "role",
            "is_active",
            "joined_at",
        ]

        read_only_fields = fields