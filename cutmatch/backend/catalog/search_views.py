
from decimal import Decimal, InvalidOperation

from django.db.models import (
    Avg,
    Count,
    Min,
    Q,
    F,
    Exists,
    OuterRef,
    Subquery,
    IntegerField,
    FloatField,
    DecimalField,
    Value,
)

from django.db.models.functions import Coalesce

from rest_framework import viewsets

from rest_framework.permissions import AllowAny

from rest_framework.exceptions import ValidationError

from rest_framework.pagination import PageNumberPagination

from organizations.models import (
    Organization,
    Membership,
)

from reviews.models import Review

from mediafiles.models import MediaImage

from .models import (
    BarberProfile,
    BarberService,
)

from .search_serializers import (
    SearchBarberSerializer,
    SearchOrganizationSerializer,
)


class SearchPagination(PageNumberPagination):

    page_size = 12

    page_size_query_param = "page_size"

    max_page_size = 48


def parse_number(params, key, maximum=None):

    value = params.get(key)

    if value is None or value == "":
        return None

    try:

        number = Decimal(value)

    except (InvalidOperation, ValueError):

        raise ValidationError({
            key: "Укажите корректное число."
        })

    if not number.is_finite() or number < 0:

        raise ValidationError({
            key: "Число должно быть неотрицательным."
        })

    if maximum is not None and number > maximum:

        raise ValidationError({
            key: f"Максимальное значение: {maximum}."
        })

    return number


def public_barbers():

    return BarberProfile.objects.filter(

        is_active=True,

        membership__role=Membership.Role.BARBER,

        membership__is_active=True,

        membership__user__is_active=True,

        membership__organization__status=(
            Organization.Status.ACTIVE
        ),

    )


def public_assignments():

    return BarberService.objects.filter(

        barber__is_active=True,

        barber__membership__role=Membership.Role.BARBER,

        barber__membership__is_active=True,

        barber__membership__user__is_active=True,

        barber__membership__organization__status=(
            Organization.Status.ACTIVE
        ),

        service__is_active=True,

        service__organization_id=F(
            "barber__membership__organization_id"
        ),

    )


def public_reviews():

    return Review.objects.filter(

        booking__status="completed",

        booking__barber__membership__organization__status=(
            Organization.Status.ACTIVE
        ),

    )


def annotate_catalog(
    queryset,
    reviews,
    review_group,
    services,
    service_group,
    images
):

    review_stats = (

        reviews.order_by()

        .values(review_group)

        .annotate(

            average=Avg("rating"),

            total=Count("id"),

        )

    )

    service_stats = (

        services.order_by()

        .values(service_group)

        .annotate(

            total=Count(
                "service_id",
                distinct=True
            ),

            minimum=Min("service__price"),

        )

    )

    return queryset.annotate(

        rating=Subquery(

            review_stats.values("average")[:1],

            output_field=FloatField(),

        ),

        reviews_count=Coalesce(

            Subquery(

                review_stats.values("total")[:1],

                output_field=IntegerField(),

            ),

            Value(0),

        ),

        services_count=Coalesce(

            Subquery(

                service_stats.values("total")[:1],

                output_field=IntegerField(),

            ),

            Value(0),

        ),

        min_price=Subquery(

            service_stats.values("minimum")[:1],

            output_field=DecimalField(
                max_digits=12,
                decimal_places=2
            ),

        ),

        image_path=Subquery(

            images.order_by("-id")

            .values("image")[:1]

        ),

    )


def filter_by_price(queryset, assignments, params):

    minimum = parse_number(params, "min_price")

    maximum = parse_number(params, "max_price")

    if (

        minimum is not None

        and maximum is not None

        and minimum > maximum

    ):

        raise ValidationError({

            "price":
                "Минимальная цена не может превышать максимальную."

        })

    if minimum is None and maximum is None:
        return queryset

    if minimum is not None:

        assignments = assignments.filter(
            service__price__gte=minimum
        )

    if maximum is not None:

        assignments = assignments.filter(
            service__price__lte=maximum
        )

    return queryset.filter(
        Exists(assignments)
    )


def apply_ordering(queryset, ordering, barber=False):

    options = {

        "recommended": [

            F("rating").desc(nulls_last=True),

            "-reviews_count",

            "id",

        ],

        "rating": [

            F("rating").desc(nulls_last=True),

            "-reviews_count",

            "id",

        ],

        "price_asc": [

            F("min_price").asc(nulls_last=True),

            "id",

        ],

        "price_desc": [

            F("min_price").desc(nulls_last=True),

            "id",

        ],

        "reviews": [

            "-reviews_count",

            F("rating").desc(nulls_last=True),

            "id",

        ],

        "newest": ["-id"],

    }

    if barber:

        options["experience"] = [

            "-experience",

            "id",

        ]

    if ordering not in options:

        raise ValidationError({

            "ordering":
                "Некорректный способ сортировки."

        })

    return queryset.order_by(*options[ordering])


class BarberSearchViewSet(
    viewsets.ReadOnlyModelViewSet
):

    permission_classes = [AllowAny]

    serializer_class = SearchBarberSerializer

    pagination_class = SearchPagination

    def get_queryset(self):

        params = self.request.query_params

        queryset = public_barbers().select_related(

            "membership__organization"

        )

        reviews = public_reviews().filter(

            booking__barber_id=OuterRef("pk")

        )

        services = public_assignments().filter(

            barber_id=OuterRef("pk")

        )

        images = MediaImage.objects.filter(

            barber_id=OuterRef("pk"),

            kind=MediaImage.Kind.BARBER_PHOTO,

        )

        queryset = annotate_catalog(

            queryset,

            reviews,

            "booking__barber_id",

            services,

            "barber_id",

            images,

        )

        search = params.get("search", "").strip()

        district = params.get("district", "").strip()

        city = params.get("city", "").strip()

        service = params.get("service", "").strip()

        if search:

            queryset = queryset.filter(

                Q(display_name__icontains=search)

                | Q(specialization__icontains=search)

                | Q(description__icontains=search)

                | Q(
                    membership__organization__name__icontains=search
                )

            )

        if district:

            queryset = queryset.filter(

                membership__organization__district__icontains=district

            )

        if city:

            queryset = queryset.filter(

                membership__organization__city__iexact=city

            )

        if service:

            services = services.filter(

                service__name__icontains=service

            )

            queryset = queryset.filter(
                Exists(services)
            )

        experience = parse_number(
            params,
            "experience",
            maximum=80
        )

        rating = parse_number(
            params,
            "min_rating",
            maximum=5
        )

        if experience is not None:

            queryset = queryset.filter(
                experience__gte=experience
            )

        if rating is not None and rating > 0:

            queryset = queryset.filter(
                rating__gte=float(rating)
            )

        queryset = filter_by_price(

            queryset,

            services,

            params,

        )

        return apply_ordering(

            queryset,

            params.get("ordering", "recommended"),

            barber=True,

        )


class OrganizationSearchViewSet(
    viewsets.ReadOnlyModelViewSet
):

    permission_classes = [AllowAny]

    serializer_class = SearchOrganizationSerializer

    pagination_class = SearchPagination

    def get_queryset(self):

        params = self.request.query_params

        queryset = Organization.objects.filter(

            status=Organization.Status.ACTIVE

        )

        reviews = public_reviews().filter(

            booking__barber__membership__organization_id=(
                OuterRef("pk")
            )

        )

        services = public_assignments().filter(

            barber__membership__organization_id=(
                OuterRef("pk")
            )

        )

        images = MediaImage.objects.filter(

            organization_id=OuterRef("pk"),

            kind=MediaImage.Kind.ORGANIZATION_LOGO,

        )

        queryset = annotate_catalog(

            queryset,

            reviews,

            "booking__barber__membership__organization_id",

            services,

            "barber__membership__organization_id",

            images,

        )

        barber_counts = (

            public_barbers()

            .filter(

                membership__organization_id=OuterRef("pk")

            )

            .order_by()

            .values("membership__organization_id")

            .annotate(total=Count("id"))

            .values("total")

        )

        queryset = queryset.annotate(

            barbers_count=Coalesce(

                Subquery(

                    barber_counts[:1],

                    output_field=IntegerField(),

                ),

                Value(0),

            )

        )

        search = params.get("search", "").strip()

        district = params.get("district", "").strip()

        city = params.get("city", "").strip()

        organization_type = params.get("type", "")

        service = params.get("service", "").strip()

        if search:

            queryset = queryset.filter(

                Q(name__icontains=search)

                | Q(description__icontains=search)

                | Q(address__icontains=search)

            )

        if district:

            queryset = queryset.filter(
                district__icontains=district
            )

        if city:

            queryset = queryset.filter(
                city__iexact=city
            )

        if organization_type:

            queryset = queryset.filter(
                type=organization_type
            )

        if service:

            services = services.filter(
                service__name__icontains=service
            )

            queryset = queryset.filter(
                Exists(services)
            )

        rating = parse_number(

            params,

            "min_rating",

            maximum=5,

        )

        if rating is not None and rating > 0:

            queryset = queryset.filter(

                rating__gte=float(rating)

            )

        queryset = filter_by_price(

            queryset,

            services,

            params,

        )

        return apply_ordering(

            queryset,

            params.get("ordering", "recommended"),

        )
