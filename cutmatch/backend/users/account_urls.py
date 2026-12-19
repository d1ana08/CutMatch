
from django.urls import path

from .account_views import (
    AccountView,
    ChangePasswordView,
    PasswordResetRequestView,
    PasswordResetConfirmView,
)


urlpatterns = [

    path(

        "account/",

        AccountView.as_view(),

        name="account"

    ),

    path(

        "change-password/",

        ChangePasswordView.as_view(),

        name="change-password"

    ),

    path(

        "password-reset/",

        PasswordResetRequestView.as_view(),

        name="password-reset"

    ),

    path(

        "password-reset-confirm/",

        PasswordResetConfirmView.as_view(),

        name="password-reset-confirm"

    ),

]
