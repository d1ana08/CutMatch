
from django.contrib.auth import get_user_model

from django.contrib.auth.password_validation import (
    validate_password,
)

from django.core.exceptions import (
    ValidationError as DjangoValidationError,
)

from rest_framework import serializers


User = get_user_model()


def check_password_strength(password, user):

    try:

        validate_password(password, user=user)

    except DjangoValidationError as error:

        raise serializers.ValidationError(
            error.messages
        )


class AccountSerializer(serializers.ModelSerializer):

    class Meta:

        model = User

        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "phone",
            "date_joined",
        ]

        read_only_fields = [
            "id",
            "username",
            "email",
            "date_joined",
        ]


class ChangePasswordSerializer(serializers.Serializer):

    old_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False
    )

    new_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        max_length=128
    )

    new_password_confirm = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        max_length=128
    )

    def validate(self, attrs):

        user = self.context["request"].user

        if not user.check_password(
            attrs["old_password"]
        ):

            raise serializers.ValidationError({

                "old_password":
                    "Текущий пароль указан неверно."

            })

        if attrs["new_password"] != attrs[
            "new_password_confirm"
        ]:

            raise serializers.ValidationError({

                "new_password_confirm":
                    "Пароли не совпадают."

            })

        if attrs["old_password"] == attrs[
            "new_password"
        ]:

            raise serializers.ValidationError({

                "new_password":
                    "Новый пароль должен отличаться от текущего."

            })

        check_password_strength(
            attrs["new_password"],
            user
        )

        return attrs


class PasswordResetRequestSerializer(
    serializers.Serializer
):

    email = serializers.EmailField()


class PasswordResetConfirmSerializer(
    serializers.Serializer
):

    uid = serializers.CharField(
        max_length=128
    )

    token = serializers.CharField(
        max_length=256
    )

    new_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        max_length=128
    )

    new_password_confirm = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        max_length=128
    )

    def validate(self, attrs):

        if attrs["new_password"] != attrs[
            "new_password_confirm"
        ]:

            raise serializers.ValidationError({

                "new_password_confirm":
                    "Пароли не совпадают."

            })

        return attrs
