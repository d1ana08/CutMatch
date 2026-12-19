
import logging

from urllib.parse import urlencode

from django.conf import settings

from django.contrib.auth import (
    get_user_model,
    update_session_auth_hash,
)

from django.contrib.auth.tokens import (
    default_token_generator,
)

from django.core.mail import send_mail

from django.core.exceptions import ValidationError as DjangoValidationError

from django.db import transaction

from django.utils.encoding import (
    force_bytes,
    force_str,
)

from django.utils.http import (
    urlsafe_base64_encode,
    urlsafe_base64_decode,
)

from rest_framework import generics

from rest_framework.views import APIView

from rest_framework.permissions import (
    AllowAny,
    IsAuthenticated,
)

from rest_framework.response import Response

from rest_framework.exceptions import ValidationError

from rest_framework.throttling import (
    AnonRateThrottle,
    UserRateThrottle,
)

from .account_serializers import (
    AccountSerializer,
    ChangePasswordSerializer,
    PasswordResetRequestSerializer,
    PasswordResetConfirmSerializer,
    check_password_strength,
)


User = get_user_model()

logger = logging.getLogger(__name__)


class PasswordResetAnonThrottle(AnonRateThrottle):

    scope = "password_reset_anon"

    rate = "5/hour"


class PasswordResetUserThrottle(UserRateThrottle):

    scope = "password_reset_user"

    rate = "5/hour"


class PasswordChangeThrottle(UserRateThrottle):

    scope = "password_change"

    rate = "10/hour"


class AccountView(generics.RetrieveUpdateAPIView):

    serializer_class = AccountSerializer

    permission_classes = [IsAuthenticated]

    http_method_names = [
        "get",
        "patch",
        "head",
        "options",
    ]

    def get_object(self):

        return self.request.user


class ChangePasswordView(APIView):

    permission_classes = [IsAuthenticated]

    throttle_classes = [
        PasswordChangeThrottle,
    ]

    def post(self, request):

        serializer = ChangePasswordSerializer(

            data=request.data,

            context={
                "request": request
            }

        )

        serializer.is_valid(
            raise_exception=True
        )

        user = request.user

        user.set_password(

            serializer.validated_data[
                "new_password"
            ]

        )

        user.save(
            update_fields=["password"]
        )

        update_session_auth_hash(
            request,
            user
        )

        return Response({

            "message":
                "Пароль успешно изменён."

        })


class PasswordResetRequestView(APIView):

    permission_classes = [AllowAny]

    throttle_classes = [
        PasswordResetAnonThrottle,
        PasswordResetUserThrottle,
    ]

    def post(self, request):

        serializer = PasswordResetRequestSerializer(

            data=request.data

        )

        serializer.is_valid(
            raise_exception=True
        )

        email = serializer.validated_data[
            "email"
        ]

        users = User.objects.filter(

            email__iexact=email,

            is_active=True,

        )

        for user in users:

            if not user.has_usable_password():

                continue

            uid = urlsafe_base64_encode(
                force_bytes(user.pk)
            )

            token = default_token_generator.make_token(
                user
            )

            query = urlencode({

                "uid": uid,

                "token": token,

            })

            frontend_url = settings.FRONTEND_URL.rstrip(
                "/"
            )

            reset_url = (

                f"{frontend_url}/reset-password?"

                f"{query}"

            )

            name = (

                user.first_name

                or user.username

            )

            message = (

                f"Здравствуйте, {name}!\n\n"

                "Вы запросили восстановление "
                "пароля CutMatch.\n\n"

                "Для установки нового пароля "
                "перейдите по ссылке:\n\n"

                f"{reset_url}\n\n"

                "Ссылка действительна 30 минут.\n\n"

                "Если вы не запрашивали "
                "восстановление пароля, "
                "проигнорируйте это письмо.\n\n"

                "Команда CutMatch"

            )

            try:

                send_mail(

                    subject="Восстановление пароля CutMatch",

                    message=message,

                    from_email=settings.DEFAULT_FROM_EMAIL,

                    recipient_list=[user.email],

                    fail_silently=False,

                )

            except Exception:

                logger.error(
                    "Password reset email delivery failed."
                )

        return Response({

            "message":

                "Если аккаунт с таким email существует, "
                "инструкция по восстановлению "
                "будет отправлена."

        })


class PasswordResetConfirmView(APIView):

    permission_classes = [AllowAny]

    throttle_classes = [
        PasswordResetAnonThrottle,
        PasswordResetUserThrottle,
    ]

    @transaction.atomic
    def post(self, request):

        serializer = PasswordResetConfirmSerializer(

            data=request.data

        )

        serializer.is_valid(
            raise_exception=True
        )

        data = serializer.validated_data

        try:

            user_id = force_str(

                urlsafe_base64_decode(
                    data["uid"]
                )

            )

            user = User.objects.select_for_update().get(

                pk=user_id,

                is_active=True,

            )

        except (

            User.DoesNotExist,

            ValueError,

            TypeError,

            OverflowError,

            UnicodeDecodeError,

            DjangoValidationError,

        ):

            raise ValidationError({

                "token":
                    "Ссылка недействительна или устарела."

            })

        if not default_token_generator.check_token(

            user,

            data["token"]

        ):

            raise ValidationError({

                "token":
                    "Ссылка недействительна или устарела."

            })

        check_password_strength(

            data["new_password"],

            user

        )

        user.set_password(
            data["new_password"]
        )

        user.save(
            update_fields=["password"]
        )

        return Response({

            "message":
                "Пароль успешно восстановлен."

        })
