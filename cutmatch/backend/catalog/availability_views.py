
from datetime import date, time, timedelta

from django.db.models import Q

from django.utils import timezone

from rest_framework.views import APIView

from rest_framework.permissions import AllowAny

from rest_framework.exceptions import ValidationError

from rest_framework.pagination import PageNumberPagination

from organizations.models import Membership

from mediafiles.models import MediaImage

from .models import BarberService

from .availability_search import (

    BISHKEK_TZ,

    load_day_data,

    find_available_slots,

)


class AvailabilityPagination(PageNumberPagination):

    page_size = 12

    page_size_query_param = "page_size"

    max_page_size = 24


class AvailabilitySearchView(APIView):

    permission_classes = [AllowAny]


    def get(self, request):

        params = request.query_params

        today = timezone.now().astimezone(
            BISHKEK_TZ
        ).date()


        # Дата посещения

        date_value = params.get(
            "date",
            today.isoformat()
        )

        try:

            selected_date = date.fromisoformat(
                date_value
            )

        except ValueError:

            raise ValidationError({

                "date":
                    "Используйте формат YYYY-MM-DD."

            })

        if selected_date < today:

            raise ValidationError({

                "date":
                    "Нельзя искать записи на прошедшую дату."

            })

        if selected_date > today + timedelta(days=30):

            raise ValidationError({

                "date":
                    "Поиск доступен на ближайшие 30 дней."

            })


        # Желаемое время

        preferred_time = None

        time_value = params.get("time")

        if time_value:

            try:

                preferred_time = time.fromisoformat(
                    time_value
                )

                if preferred_time.tzinfo is not None:

                    raise ValueError

            except ValueError:

                raise ValidationError({

                    "time":
                        "Используйте формат HH:MM."

                })


        # Продолжительность услуги

        duration = None

        duration_value = params.get("duration")

        if duration_value:

            try:

                duration = int(duration_value)

            except ValueError:

                raise ValidationError({

                    "duration":
                        "Укажите продолжительность в минутах."

                })

            if duration < 15 or duration > 480:

                raise ValidationError({

                    "duration":
                        "Допустимая продолжительность: 15–480 минут."

                })


        # Только активные мастера и услуги

        assignments = BarberService.objects.filter(

            barber__is_active=True,

            barber__membership__is_active=True,

            barber__membership__role=Membership.Role.BARBER,

            barber__membership__user__is_active=True,

            barber__membership__organization__status="active",

            service__is_active=True,

        ).select_related(

            "barber",

            "barber__membership__organization",

            "service",

        ).order_by(

            "barber_id",

            "service__price",

            "service_id",

        )


        # Поиск по услуге

        service_name = params.get(
            "service",
            ""
        ).strip()

        if service_name:

            assignments = assignments.filter(

                service__name__icontains=service_name

            )


        # Фильтр по району

        district = params.get(
            "district",
            ""
        ).strip()

        if district:

            assignments = assignments.filter(

                barber__membership__organization__district__icontains=(
                    district
                )

            )


        # Поиск по имени мастера

        search = params.get(
            "search",
            ""
        ).strip()

        if search:

            assignments = assignments.filter(

                Q(
                    barber__display_name__icontains=search
                )

                | Q(
                    barber__membership__organization__name__icontains=search
                )

            )

        if duration is not None:

            assignments = assignments.filter(
                service__duration=duration
            )

        assignments = list(assignments)

        assignments = [

            assignment

            for assignment in assignments

            if (

                assignment.service.organization_id

                ==

                assignment.barber.membership.organization_id

            )

        ]

        barber_ids = list({

            assignment.barber_id

            for assignment in assignments

        })


        # Получаем расписание и занятость
        # сразу для всех подходящих мастеров

        schedules, busy_intervals = load_day_data(

            barber_ids,

            selected_date,

        )


        # Получаем фотографии мастеров

        photo_paths = dict(

            MediaImage.objects.filter(

                barber_id__in=barber_ids,

                kind=MediaImage.Kind.BARBER_PHOTO,

            ).values_list(

                "barber_id",

                "image",

            )

        )


        # Расчёт свободных интервалов

        results = {}

        for assignment in assignments:

            barber = assignment.barber

            service = assignment.service

            slots = find_available_slots(

                working_intervals=schedules.get(
                    barber.id, []
                ),

                busy_intervals=busy_intervals.get(
                    barber.id, []
                ),

                duration=service.duration,

                date=selected_date,

                preferred_time=preferred_time,

                limit=6,

            )

            if not slots:

                continue

            organization = barber.membership.organization

            if barber.id not in results:

                image_url = None

                photo_path = photo_paths.get(
                    barber.id
                )

                if photo_path:

                    from django.conf import settings

                    image_url = request.build_absolute_uri(

                        settings.MEDIA_URL + photo_path

                    )

                results[barber.id] = {

                    "id": barber.id,

                    "display_name": barber.display_name,

                    "specialization": barber.specialization,

                    "experience": barber.experience,

                    "organization_id": organization.id,

                    "organization_name": organization.name,

                    "district": organization.district,

                    "address": organization.address,

                    "image_url": image_url,

                    "nearest_time": slots[0].isoformat(),

                    "services": [],

                }

            item = results[barber.id]

            if slots[0].isoformat() < item["nearest_time"]:

                item["nearest_time"] = slots[0].isoformat()

            item["services"].append({

                "id": service.id,

                "name": service.name,

                "price": str(service.price),

                "duration": service.duration,

                "available_times": [

                    slot.isoformat()

                    for slot in slots

                ],

            })


        # Сортировка по ближайшему свободному времени

        items = sorted(

            results.values(),

            key=lambda item: (

                item["nearest_time"],

                item["id"],

            )

        )

        paginator = AvailabilityPagination()

        page = paginator.paginate_queryset(
            items,
            request,
            view=self
        )

        return paginator.get_paginated_response(page)
