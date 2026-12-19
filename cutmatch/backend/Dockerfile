FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

RUN useradd --create-home --uid 10001 cutmatch

COPY --chown=cutmatch:cutmatch . .

RUN mkdir -p /app/media /app/staticfiles \
    && chown -R cutmatch:cutmatch /app

USER cutmatch

EXPOSE 8000

CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]