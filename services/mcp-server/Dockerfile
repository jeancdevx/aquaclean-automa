FROM python:3.12.16-slim-bookworm@sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64
WORKDIR /app

ENV UV_PROJECT_ENVIRONMENT=/opt/venv
ENV PATH="/opt/venv/bin:$PATH"
ENV UV_PYTHON_DOWNLOADS=never
RUN pip install --no-cache-dir uv==0.13.10

COPY services/mcp-server/pyproject.toml services/mcp-server/uv.lock ./
COPY services/mcp-server/src ./src
RUN uv sync --frozen --no-dev --no-editable --python /usr/local/bin/python

ENV MCP_TRANSPORT=streamable-http
ENV MCP_HOST=0.0.0.0
ENV MCP_PORT=8001
EXPOSE 8001
CMD ["python", "-m", "mcp_server.server"]
