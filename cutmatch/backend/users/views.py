
from django.contrib.auth import authenticate, login, logout
from django.db import IntegrityError, transaction
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect

from drf_spectacular.utils import extend_schema

from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.throttling import AnonRateThrottle

from .serializers import (
    RegisterSerializer,
    LoginSerializer,
    UserSerializer,
)


class AuthThrottle(AnonRateThrottle):
    scope = "auth"


class CSRFView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        responses={
            200: {
                "type": "object",
                "properties": {
                    "csrfToken": {"type": "string"}
                }
            }
        }
    )
    def get(self, request):
        return Response({
            "csrfToken": get_token(request)
        })


@method_decorator(csrf_protect, name="dispatch")
class RegisterView(APIView):

    permission_classes = [AllowAny]
    throttle_classes = [AuthThrottle]

    @extend_schema(
        request=RegisterSerializer,
        responses={201: UserSerializer}
    )
    def post(self, request):

        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            with transaction.atomic():
                user = serializer.save()
        except IntegrityError:
            return Response(
                {"detail": "Пользователь уже существует."},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            UserSerializer(user).data,
            status=status.HTTP_201_CREATED
        )


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):

    permission_classes = [AllowAny]
    throttle_classes = [AuthThrottle]

    @extend_schema(
        request=LoginSerializer,
        responses=UserSerializer
    )
    def post(self, request):

        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = authenticate(
            request=request._request,
            email=serializer.validated_data["email"].lower(),
            password=serializer.validated_data["password"]
        )

        if user is None:
            return Response(
                {"detail": "Неверный email или пароль."},
                status=status.HTTP_401_UNAUTHORIZED
            )

        login(request._request, user)

        return Response(UserSerializer(user).data)


class LogoutView(APIView):

    permission_classes = [IsAuthenticated]

    @extend_schema(request=None, responses={204: None})
    def post(self, request):

        logout(request._request)

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )


class MeView(APIView):

    permission_classes = [IsAuthenticated]

    @extend_schema(responses=UserSerializer)
    def get(self, request):

        return Response(
            UserSerializer(request.user).data
        )
