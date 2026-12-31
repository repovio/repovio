# Tools for the agent. The container gets no credential except the key of the model provider.
FROM node:24-bookworm

ARG OPENCODE_VERSION=2.6.7
ARG CLAUDE_CODE_VERSION=2.1.358
ARG CODEX_VERSION=0.180.0
ARG OPENCHAMBER_VERSION=2.12.1

RUN npm install --global --no-audit --no-fund \
    "@opencode/cli@$OPENCODE_VERSION" "@anthropic-ai/claude-code@$CLAUDE_CODE_VERSION" "@openai/codex@$CODEX_VERSION" \
    "@openchamber/web@$OPENCHAMBER_VERSION" \
  && corepack enable \
  && install -d -o node -g node /projects

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 DISABLE_AUTOUPDATER=1 HOME=/home/node
USER node
WORKDIR /projects
EXPOSE 4096
CMD ["opencode", "serve", "--hostname", "0.0.0.0", "--port", "4096"]
