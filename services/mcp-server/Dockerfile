FROM python:3.12-slim
WORKDIR /app

COPY services/mcp-server/pyproject.toml ./
COPY services/mcp-server/src ./src
RUN pip install --no-cache-dir .

ENV MCP_TRANSPORT=streamable-http
ENV MCP_HOST=0.0.0.0
ENV MCP_PORT=8001
EXPOSE 8001

CMD ["python", "-m", "mcp_server.server"]
