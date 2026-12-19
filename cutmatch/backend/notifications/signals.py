
from zoneinfo import ZoneInfo

from django.db.models.signals import (
    pre_save,
    post_save,
)

from django.dispatch import receiver

from django.utils import timezone

from bookings.models import Booking

from organizations.models import (
    Organization,
    Membership,
)

from invitations.models import Invitation

from reviews.models import Review

from .models import Notification

from .services import notify, notify_many


def format_datetime(value):

    return timezone.localtime(

        value,

        ZoneInfo("Asia/Bishkek")

    ).strftime("%d.%m.%Y в %H:%M")


@receiver(pre_save, sender=Booking)
def remember_booking_state(
    sender,
    instance,
    raw=False,
    **kwargs
):

    if raw:

        return

    instance._previous_notification_state = None

    if instance.pk:

        instance._previous_notification_state = (
            Booking.objects.filter(
                pk=instance.pk
            ).values(
                "status",
                "start",
            ).first()
        )


@receiver(post_save, sender=Booking)
def booking_notifications(

    sender,

    instance,

    created,

    raw=False,

    **kwargs

):

    if raw:

        return

    previous = getattr(

        instance,

        "_previous_notification_state",

        None

    )

    client_id = instance.client_id

    barber_user_id = instance.barber.membership.user_id

    service_name = instance.service.name

    barber_name = instance.barber.display_name

    booking_time = format_datetime(
        instance.start
    )

    client_name = (

        instance.client.get_full_name()

        or instance.client.username

    )

    event = None

    if created:

        event = "created"

    elif previous:

        if previous["status"] != instance.status:

            event = instance.status

        elif previous["start"] != instance.start:

            event = "rescheduled"

    if event is None:

        return


    if event == "created":

        notify(

            client_id,

            "Новая запись",

            (
                f"Вы записаны на услугу "
                f"«{service_name}» к мастеру "
                f"{barber_name}. "
                f"Время: {booking_time}."
            ),

            Notification.Type.BOOKING,

            "/bookings",

        )

        if barber_user_id != client_id:

            notify(

                barber_user_id,

                "Новый клиент",

                (
                    f"{client_name} записался "
                    f"на услугу «{service_name}». "
                    f"Время: {booking_time}."
                ),

                Notification.Type.BOOKING,

                "/barber-dashboard",

            )


    elif event == "cancelled":

        notify(

            client_id,

            "Запись отменена",

            (
                f"Запись #{instance.id} "
                f"на услугу «{service_name}» отменена."
            ),

            Notification.Type.BOOKING,

            "/bookings",

        )

        if barber_user_id != client_id:

            notify(

                barber_user_id,

                "Отмена бронирования",

                (
                    f"Запись клиента {client_name} "
                    f"на {booking_time} отменена."
                ),

                Notification.Type.BOOKING,

                "/barber-dashboard",

            )


    elif event == "rescheduled":

        notify(

            client_id,

            "Запись перенесена",

            (
                f"Новое время посещения: "
                f"{booking_time}."
            ),

            Notification.Type.BOOKING,

            "/bookings",

        )

        if barber_user_id != client_id:

            notify(

                barber_user_id,

                "Клиент перенёс запись",

                (
                    f"Новое время записи клиента "
                    f"{client_name}: {booking_time}."
                ),

                Notification.Type.BOOKING,

                "/barber-dashboard",

            )


    elif event == "in_progress":

        notify(

            client_id,

            "Обслуживание началось",

            (
                f"Мастер {barber_name} "
                f"начал обслуживание."
            ),

            Notification.Type.BOOKING,

            "/bookings",

        )


    elif event == "completed":

        notify(

            client_id,

            "Услуга завершена",

            (
                f"Услуга «{service_name}» завершена. "
                f"Оцените работу мастера."
            ),

            Notification.Type.BOOKING,

            "/bookings",

        )


    elif event == "no_show":

        notify(

            client_id,

            "Пропущенная запись",

            (
                f"Запись #{instance.id} "
                f"отмечена как пропущенная."
            ),

            Notification.Type.BOOKING,

            "/bookings",

        )


@receiver(post_save, sender=Invitation)
def invitation_notifications(

    sender,

    instance,

    created,

    raw=False,

    **kwargs

):

    if raw or not created:

        return

    notify(

        instance.recipient_id,

        "Новое приглашение",

        (
            f"Организация {instance.organization.name} "
            f"приглашает вас присоединиться "
            f"в качестве мастера."
        ),

        Notification.Type.INVITATION,

        "/invitations",

    )


@receiver(pre_save, sender=Organization)
def remember_organization_status(

    sender,

    instance,

    raw=False,

    **kwargs

):

    if raw:

        return

    instance._previous_notification_status = None

    if instance.pk:

        instance._previous_notification_status = (

            Organization.objects.filter(

                pk=instance.pk

            ).values_list(

                "status",

                flat=True

            ).first()

        )


@receiver(post_save, sender=Organization)
def organization_notifications(

    sender,

    instance,

    created,

    raw=False,

    **kwargs

):

    if raw or created:

        return

    previous_status = getattr(

        instance,

        "_previous_notification_status",

        None

    )

    if not previous_status:

        return

    if previous_status == instance.status:

        return

    messages = {

        "active": (

            "Организация одобрена",

            (
                f"Организация {instance.name} "
                f"успешно прошла модерацию."
            ),

        ),

        "blocked": (

            "Организация заблокирована",

            (
                f"Организация {instance.name} "
                f"больше недоступна в публичном каталоге."
            ),

        ),

        "pending": (

            "Повторная модерация",

            (
                f"Организация {instance.name} "
                f"отправлена на повторную проверку."
            ),

        ),

    }

    data = messages.get(instance.status)

    if not data:

        return

    title, message = data

    owner_ids = Membership.objects.filter(

        organization=instance,

        role=Membership.Role.OWNER,

        is_active=True,

        user__is_active=True,

    ).values_list(

        "user_id",

        flat=True

    )

    notify_many(

        owner_ids,

        title,

        message,

        Notification.Type.ORGANIZATION,

        "/dashboard",

    )


@receiver(post_save, sender=Review)
def review_notifications(

    sender,

    instance,

    created,

    raw=False,

    **kwargs

):

    if raw or not created:

        return

    barber = instance.booking.barber

    notify(

        barber.membership.user_id,

        "Новый отзыв",

        (
            f"Клиент оставил вам оценку "
            f"{instance.rating} из 5."
        ),

        Notification.Type.REVIEW,

        f"/barbers/{barber.id}",

    )
