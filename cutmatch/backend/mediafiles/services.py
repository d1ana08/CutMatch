
from io import BytesIO

from PIL import Image, ImageOps, UnidentifiedImageError

from django.core.files.base import ContentFile

from rest_framework.exceptions import ValidationError


MAX_FILE_SIZE = 5 * 1024 * 1024

MAX_PIXELS = 25_000_000

ALLOWED_FORMATS = {
    "JPEG",
    "PNG",
    "WEBP",
}


def process_image(uploaded_file, kind):

    if uploaded_file.size > MAX_FILE_SIZE:

        raise ValidationError({

            "image":
                "Размер изображения не должен превышать 5 МБ."

        })

    try:

        uploaded_file.seek(0)

        with Image.open(uploaded_file) as source:

            if source.format not in ALLOWED_FORMATS:

                raise ValidationError({

                    "image":
                        "Поддерживаются JPEG, PNG и WebP."

                })

            if source.width * source.height > MAX_PIXELS:

                raise ValidationError({

                    "image":
                        "Слишком большое разрешение изображения."

                })

            if getattr(source, "is_animated", False):

                raise ValidationError({

                    "image":
                        "Анимированные изображения не поддерживаются."

                })

            source.verify()

        uploaded_file.seek(0)

        with Image.open(uploaded_file) as source:

            image = ImageOps.exif_transpose(source)

            if kind == "portfolio":

                image.thumbnail(
                    (1600, 1600),
                    Image.Resampling.LANCZOS
                )

            else:

                image.thumbnail(
                    (800, 800),
                    Image.Resampling.LANCZOS
                )

            if "A" in image.getbands() or (
                image.mode == "P"
                and "transparency" in image.info
            ):

                image = image.convert("RGBA")

            else:

                image = image.convert("RGB")

            output = BytesIO()

            image.save(

                output,

                format="WEBP",

                quality=85,

                method=4,

            )

            return ContentFile(

                output.getvalue(),

                name="image.webp"

            )

    except (

        UnidentifiedImageError,

        Image.DecompressionBombError,

        OSError,

        ValueError,

    ):

        raise ValidationError({

            "image":
                "Файл повреждён или не является изображением."

        })
