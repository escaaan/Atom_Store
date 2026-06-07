FROM python:3.12-slim

WORKDIR /app

COPY backend/ ./backend/
COPY frontend/ ./frontend/

RUN pip install --no-cache-dir -r backend/requirements.txt

RUN mkdir -p /app/backend

EXPOSE 8000

CMD ["sh", "-c", "cd /app/backend && python seed_db.py && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
