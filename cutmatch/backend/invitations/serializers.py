
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction

from rest_framework import serializers

from organizations.models import Organization, Membership
from organizations.permissions import check_owner

from .models import Invitation


User = get_user_model()


class InvitationSerializer(serializers.ModelSerializer):

    organization_name = serializers.CharField(
        source="organization.name",
        read_only=True
    )

    recipient_email = serializers.EmailField(
        source="recipient.email",
        read_only=True
    )

    sender_name = serializers.SerializerMethodField()

    class Meta:

        model = Invitation

        fields = [
            "id",
            "organization",
            "organization_name",
            "recipient_email",
            "sender_name",
            "status",
            "created_at",
            "responded_at",
        ]

        read_only_fields = fields

    def get_sender_name(self, obj):

        return (
            obj.invited_by.get_full_name()
            or obj.invited_by.username
        )


class CreateInvitationSerializer(serializers.Serializer):

    organization = serializers.PrimaryKeyRelatedField(
        queryset=Organization.objects.all()
    )

    email = serializers.EmailField()


    def validate(self, attrs):

        organization = attrs["organization"]

        user = self.context["request"].user

        check_owner(user, organization.id)

        if organization.status == Organization.Status.BLOCKED:

            raise serializers.ValidationError(
                "Организация заблокирована."
            )

        recipients = User.objects.filter(
            email__iexact=attrs["email"],
            is_active=True
        )

        if recipients.count() != 1:

            raise serializers.ValidationError({
                "email": "Активный аккаунт не найден."
            })

        recipient = recipients.first()

        if recipient.id == user.id:

            raise serializers.ValidationError(
                "Нельзя приглашать самого себя."
            )

        if Membership.objects.filter(
            organization=organization,
            user=recipient,
            role=Membership.Role.BARBER
        ).exists():

            raise serializers.ValidationError(
                "Пользователь уже имеет роль мастера."
            )

        if Invitation.objects.filter(
            organization=organization,
            recipient=recipient,
            status=Invitation.Status.PENDING
        ).exists():

            raise serializers.ValidationError(
                "Приглашение уже отправлено."
            )

        attrs["recipient"] = recipient

        return attrs


    def create(self, validated_data):

        try:

            with transaction.atomic():

                return Invitation.objects.create(
                    organization=validated_data["organization"],
                    recipient=validated_data["recipient"],
                    invited_by=self.context["request"].user
                )

        except IntegrityError:

            raise serializers.ValidationError(
                "Не удалось создать приглашение. "
                "Возможно, оно уже существует."
            )
