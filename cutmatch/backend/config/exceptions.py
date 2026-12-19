
import logging

from django.conf import settings

from rest_framework import status

from rest_framework.response import Response

from rest_framework.views import exception_handler


logger = logging.getLogger(
    "cutmatch.api"
)


def custom_exception_handler(exc, context):

    response = exception_handler(
        exc,
        context
    )

    if response is not None:

        return response

    if settings.DEBUG:

        return None

    view = context.get("view")

    view_name = (

        view.__class__.__name__

        if view

        else "UnknownView"

    )

    logger.error(

        "Unhandled API exception. "
        "view=%s exception_type=%s",

        view_name,

        type(exc).__name__,

    )

    return Response(

        {

            "detail":

                "Внутренняя ошибка сервера. "
                "Попробуйте позже."

        },

        status=(
            status.HTTP_500_INTERNAL_SERVER_ERROR
        ),

    )
