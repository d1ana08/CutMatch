
from rest_framework import serializers

from catalog.models import BarberProfile

from .models import Membership


class TeamMemberSerializer(serializers.ModelSerializer):

    organization_name = serializers.CharField(
        source="organization.name",
        read_only=True
    )

    user_id = serializers.IntegerField(
        read_only=True
    )

    username = serializers.CharField(
        source="user.username",
        read_only=True
    )

    email = serializers.EmailField(
        source="user.email",
        read_only=True
    )

    phone = serializers.CharField(
        source="user.phone",
        read_only=True
    )

    full_name = serializers.SerializerMethodField()

    barber_id = serializers.SerializerMethodField()

    barber_active = serializers.SerializerMethodField()

    class Meta:

        model = Membership

        fields = [
            "id",
            "organization",
            "organization_name",
            "user_id",
            "username",
            "full_name",
            "email",
            "phone",
            "role",
            "is_active",
            "barber_id",
            "barber_active",
        ]

        read_only_fields = fields


    def get_full_name(self, obj):

        return (
            obj.user.get_full_name()
            or obj.user.username
        )


    def get_barber_id(self, obj):

        profile = BarberProfile.objects.filter(
            membership=obj
        ).first()

        return profile.id if profile else None


    def get_barber_active(self, obj):

        profile = BarberProfile.objects.filter(
            membership=obj
        ).first()

        return (
            profile.is_active
            if profile
            else False
        )
