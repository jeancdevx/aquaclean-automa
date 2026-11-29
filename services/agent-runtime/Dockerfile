FROM python:3.12.16-slim-bookworm@sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64
WORKDIR /app

ENV UV_PROJECT_ENVIRONMENT=/opt/venv
ENV PATH="/opt/venv/bin:$PATH"
ENV UV_PYTHON_DOWNLOADS=never
RUN pip install --no-cache-dir uv==0.13.10

COPY services/agent-runtime/pyproject.toml services/agent-runtime/uv.lock ./
COPY services/agent-runtime/src ./src
RUN uv sync --frozen --no-dev --no-editable --python /usr/local/bin/python

EXPOSE 8000
CMD ["uvicorn", "agent_runtime.main:app", "--host", "0.0.0.0", "--port", "8000"]
