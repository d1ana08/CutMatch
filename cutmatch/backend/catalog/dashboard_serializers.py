
from django.db import transaction, IntegrityError

from rest_framework import serializers

from organizations.models import Organization, Membership
from organizations.permissions import check_owner

from .models import BarberProfile, Service, BarberService


class DashboardBarberSerializer(serializers.ModelSerializer):

    organization = serializers.IntegerField(
        source="membership.organization_id",
        read_only=True
    )

    class Meta:
        model = BarberProfile

        fields = [
            "id",
            "organization",
            "display_name",
            "specialization",
            "description",
            "photo_url",
            "experience",
            "is_active",
        ]

        read_only_fields = ["id", "organization"]


class CreateBarberSerializer(serializers.Serializer):

    organization = serializers.PrimaryKeyRelatedField(
        queryset=Organization.objects.all()
    )

    display_name = serializers.CharField(
        max_length=150
    )

    specialization = serializers.CharField(
        max_length=150,
        required=False,
        allow_blank=True
    )

    description = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=3000
    )

    experience = serializers.IntegerField(
        min_value=0,
        max_value=80,
        default=0
    )

    def validate_organization(self, organization):

        check_owner(
            self.context["request"].user,
            organization.id
        )

        if organization.status == Organization.Status.BLOCKED:
            raise serializers.ValidationError(
                "Организация заблокирована."
            )

        return organization

    @transaction.atomic
    def create(self, validated_data):

        organization = validated_data.pop("organization")

        user = self.context["request"].user

        membership, created = Membership.objects.get_or_create(
            user=user,
            organization=organization,
            role=Membership.Role.BARBER
        )

        if not membership.is_active:
            raise serializers.ValidationError(
                "Роль мастера деактивирована."
            )

        try:
            with transaction.atomic():

                return BarberProfile.objects.create(
                    membership=membership,
                    **validated_data
                )

        except IntegrityError:

            raise serializers.ValidationError(
                "У вас уже есть профиль мастера в этой организации."
            )


class DashboardServiceSerializer(serializers.ModelSerializer):

    class Meta:
        model = Service

        fields = [
            "id",
            "organization",
            "name",
            "description",
            "price",
            "duration",
            "is_active",
        ]

        read_only_fields = ["id"]

    def validate_organization(self, organization):

        check_owner(
            self.context["request"].user,
            organization.id
        )

        if organization.status == Organization.Status.BLOCKED:
            raise serializers.ValidationError(
                "Организация заблокирована."
            )

        if (
            self.instance
            and self.instance.organization_id != organization.id
        ):
            raise serializers.ValidationError(
                "Нельзя перемещать услугу в другую организацию."
            )

        return organization

    def validate_duration(self, value):

        if value < 15 or value > 480 or value % 15 != 0:

            raise serializers.ValidationError(
                "Длительность: от 15 до 480 минут, шаг 15 минут."
            )

        return value

    def validate_price(self, value):

        if value < 0:

            raise serializers.ValidationError(
                "Цена не может быть отрицательной."
            )

        return value


class DashboardBarberServiceSerializer(
    serializers.ModelSerializer
):

    barber_name = serializers.CharField(
        source="barber-dashboard.display_name",
        read_only=True
    )

    service_name = serializers.CharField(
        source="service.name",
        read_only=True
    )

    class Meta:
        model = BarberService

        fields = [
            "id",
            "barber",
            "service",
            "barber_name",
            "service_name",
        ]

        read_only_fields = ["id"]

    def validate(self, attrs):

        barber = attrs["barber"]
        service = attrs["service"]

        organization = barber.membership.organization

        check_owner(
            self.context["request"].user,
            organization.id
        )

        if service.organization_id != organization.id:

            raise serializers.ValidationError(
                "Мастер и услуга должны принадлежать одной организации."
            )

        if organization.status == Organization.Status.BLOCKED:

            raise serializers.ValidationError(
                "Организация заблокирована."
            )

        if not (
            barber.is_active
            and barber.membership.is_active
            and barber.membership.role == Membership.Role.BARBER
            and service.is_active
        ):

            raise serializers.ValidationError(
                "Мастер или услуга неактивны."
            )

        return attrs

    def create(self, validated_data):

        try:
            with transaction.atomic():

                return BarberService.objects.create(
                    **validated_data
                )

        except IntegrityError:

            raise serializers.ValidationError(
                "Эта услуга уже назначена мастеру."
            )
