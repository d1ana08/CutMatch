
from django.db import transaction

from .models import Notification


def notify(
    recipient_id,
    title,
    message,
    notification_type=Notification.Type.SYSTEM,
    link=""
):

    if not recipient_id:

        return None

    return Notification.objects.create(

        recipient_id=recipient_id,

        title=title,

        message=message,

        type=notification_type,

        link=link,

    )


def notify_many(
    recipient_ids,
    title,
    message,
    notification_type=Notification.Type.SYSTEM,
    link=""
):

    unique_ids = set(
        recipient_id
        for recipient_id in recipient_ids
        if recipient_id
    )

    notifications = [

        Notification(

            recipient_id=recipient_id,

            title=title,

            message=message,

            type=notification_type,

            link=link,

        )

        for recipient_id in unique_ids

    ]

    return Notification.objects.bulk_create(
        notifications
    )


def notify_invitation_response(invitation):

    titles = {

        "accepted": "Приглашение принято",

        "rejected": "Приглашение отклонено",

    }

    title = titles.get(invitation.status)

    if not title:

        return

    recipient_name = (

        invitation.recipient.get_full_name()

        or invitation.recipient.username

    )

    return notify(

        recipient_id=invitation.invited_by_id,

        title=title,

        message=(
            f"{recipient_name}: "
            f"{title.lower()} "
            f"в организацию {invitation.organization.name}."
        ),

        notification_type=Notification.Type.INVITATION,

        link="/invitations",

    )
