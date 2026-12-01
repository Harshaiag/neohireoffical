# Dockerfile
#
# Developed with the assistance of Google Gemini (generative AI),
# in accordance with CO3201 guidelines. AI suggestions were reviewed
# and verified by the author, including:
# - Suggesting the required NLTK corpus downloads at build time:
#       punkt, punkt_tab, averaged_perceptron_tagger, averaged_perceptron_tagger_eng
# - The base image selection, system dependency list, and layer ordering
#   were determined and tested by the author

FROM python:3.10.0-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y \
    build-essential \
    libpq-dev \
    poppler-utils \
    tesseract-ocr \
    wget \
    curl \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .

RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

RUN python -m nltk.downloader punkt punkt_tab averaged_perceptron_tagger averaged_perceptron_tagger_eng

COPY . .

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]