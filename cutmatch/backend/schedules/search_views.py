
from collections import defaultdict

from datetime import (
    date,
    time,
    datetime,
    timedelta,
)

from django.conf import settings

from django.db.models import Avg, Count, F, Q

from django.utils import timezone

from rest_framework.views import APIView

from rest_framework.permissions import AllowAny

from rest_framework.response import Response

from rest_framework.exceptions import ValidationError

from rest_framework.pagination import PageNumberPagination

from catalog.models import (
    BarberProfile,
    BarberService,
)

from organizations.models import (
    Membership,
    Organization,
)

from bookings.models import Booking

from reviews.models import Review

from mediafiles.models import MediaImage

from .models import Schedule, TimeOff

from .availability_service import (
    BISHKEK_TZ,
    calculate_available_slots,
)


class AvailabilityPagination(PageNumberPagination):

    page_size = 12

    max_page_size = 24

    page_size_query_param = "page_size"


class AvailabilitySearchView(APIView):

    permission_classes = [AllowAny]

    def get(self, request):

        params = request.query_params

        today = timezone.now().astimezone(
            BISHKEK_TZ
        ).date()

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
                    "Нельзя выбрать прошедшую дату."

            })

        if selected_date > today + timedelta(days=30):

            raise ValidationError({

                "date":
                    "Поиск доступен на ближайшие 30 дней."

            })

        requested_time = None

        time_value = params.get("time")

        if time_value:

            try:

                requested_time = datetime.strptime(

                    time_value,

                    "%H:%M"

                ).time()

            except ValueError:

                raise ValidationError({

                    "time":
                        "Используйте формат HH:MM."

                })

        duration = None

        if params.get("duration"):

            try:

                duration = int(
                    params["duration"]
                )

            except ValueError:

                raise ValidationError({

                    "duration":
                        "Укажите продолжительность в минутах."

                })

            if (
                duration < 15
                or duration > 480
                or duration % 15 != 0
            ):

                raise ValidationError({

                    "duration":
                        "Допустимо от 15 до 480 минут с шагом 15."

                })

        day_start = datetime.combine(

            selected_date,

            time.min,

            tzinfo=BISHKEK_TZ,

        )

        day_end = day_start + timedelta(
            days=1
        )

        barbers = BarberProfile.objects.filter(

            is_active=True,

            membership__role=Membership.Role.BARBER,

            membership__is_active=True,

            membership__user__is_active=True,

            membership__organization__status=(
                Organization.Status.ACTIVE
            ),

        ).select_related(

            "membership__organization"

        )

        search = params.get(
            "search", ""
        ).strip()[:150]

        district = params.get(
            "district", ""
        ).strip()[:100]

        service_name = params.get(
            "service", ""
        ).strip()[:150]

        if search:

            barbers = barbers.filter(

                Q(display_name__icontains=search)

                | Q(
                    membership__organization__name__icontains=search
                )

                | Q(
                    specialization__icontains=search
                )

            )

        if district:

            barbers = barbers.filter(

                membership__organization__district__icontains=district

            )

        barber_items = list(
            barbers.order_by("id")
        )

        barber_ids = [

            barber.id

            for barber in barber_items

        ]

        assignments = BarberService.objects.filter(

            barber_id__in=barber_ids,

            service__is_active=True,

            service__organization_id=F(
                "barber__membership__organization_id"
            ),

        ).select_related(

            "service"

        ).order_by(

            "service__price",

            "service_id"

        )

        if service_name:

            assignments = assignments.filter(

                service__name__icontains=service_name

            )

        if duration is not None:

            assignments = assignments.filter(

                service__duration=duration

            )

        services_by_barber = defaultdict(list)

        for assignment in assignments:

            services_by_barber[
                assignment.barber_id
            ].append(
                assignment.service
            )

        schedules_by_barber = defaultdict(list)

        schedules = Schedule.objects.filter(

            barber_id__in=barber_ids,

            weekday=selected_date.weekday(),

            is_working=True,

        )

        for schedule in schedules:

            schedules_by_barber[
                schedule.barber_id
            ].append(schedule)

        time_offs_by_barber = defaultdict(list)

        time_offs = TimeOff.objects.filter(

            barber_id__in=barber_ids,

            start__lt=day_end,

            end__gt=day_start,

        )

        for time_off in time_offs:

            time_offs_by_barber[
                time_off.barber_id
            ].append(time_off)

        bookings_by_barber = defaultdict(list)

        bookings = Booking.objects.filter(

            barber_id__in=barber_ids,

            start__lt=day_end,

            end__gt=day_start,

            status__in=[

                "confirmed",

                "in_progress",

            ],

        )

        for booking in bookings:

            bookings_by_barber[
                booking.barber_id
            ].append(booking)

        results = []

        for barber in barber_items:

            services = services_by_barber.get(
                barber.id, []
            )

            schedules = schedules_by_barber.get(
                barber.id, []
            )

            if not services or not schedules:
                continue

            available_services = []

            slot_cache = {}

            for service in services:

                if (

                    service.duration <= 0

                    or service.duration > 480

                ):

                    continue

                if service.duration not in slot_cache:

                    slot_cache[service.duration] = (

                        calculate_available_slots(

                            day=selected_date,

                            schedules=schedules,

                            time_offs=time_offs_by_barber.get(
                                barber.id, []
                            ),

                            bookings=bookings_by_barber.get(
                                barber.id, []
                            ),

                            duration=service.duration,

                            requested_time=requested_time,

                        )

                    )

                slots = slot_cache[
                    service.duration
                ]

                if not slots:
                    continue

                available_services.append({

                    "id": service.id,

                    "name": service.name,

                    "price": str(service.price),

                    "duration": service.duration,

                    "next_available": slots[0].isoformat(),

                    "available_count": len(slots),

                    "available_times": [

                        slot.isoformat()

                        for slot in slots[:6]

                    ],

                })

            if not available_services:
                continue

            available_services.sort(

                key=lambda item: (

                    item["next_available"],

                    item["id"],

                )

            )

            organization = (
                barber.membership.organization
            )

            results.append({

                "id": barber.id,

                "display_name": barber.display_name,

                "specialization": barber.specialization,

                "experience": barber.experience,

                "organization_id": organization.id,

                "organization_name": organization.name,

                "address": organization.address,

                "district": organization.district,

                "next_available": (

                    available_services[0]["next_available"]

                ),

                "services": available_services,

            })

        results.sort(

            key=lambda item: (

                item["next_available"],

                item["id"],

            )

        )

        paginator = AvailabilityPagination()

        page = paginator.paginate_queryset(

            results,

            request,

            view=self,

        )

        page_ids = [

            item["id"]

            for item in page

        ]

        ratings = Review.objects.filter(

            booking__barber_id__in=page_ids,

            booking__status="completed",

        ).values(

            "booking__barber_id"

        ).annotate(

            average=Avg("rating"),

            total=Count("id"),

        )

        rating_map = {

            item["booking__barber_id"]: item

            for item in ratings

        }

        images = MediaImage.objects.filter(

            barber_id__in=page_ids,

            kind=MediaImage.Kind.BARBER_PHOTO,

        )

        image_map = {

            image.barber_id: request.build_absolute_uri(
                image.image.url
            )

            for image in images

        }

        for item in page:

            rating = rating_map.get(
                item["id"]
            )

            item["rating"] = (

                round(float(rating["average"]), 2)

                if rating

                else None

            )

            item["reviews_count"] = (

                rating["total"]

                if rating

                else 0

            )

            item["image_url"] = image_map.get(
                item["id"]
            )

        return paginator.get_paginated_response(
            page
        )
