FROM node:22-alpine
LABEL org.opencontainers.image.title="Strong Tower Consulting Freight AI Governance CLI"
LABEL org.opencontainers.image.description="Zero-dependency 12-Factor Freight AI Governance and TMS data-readiness scoring CLI for motor carriers, LTL fleets, and brokerages by Strong Tower Consulting, LLC (est. 2008)."
LABEL org.opencontainers.image.vendor="Strong Tower Consulting, LLC"
LABEL org.opencontainers.image.url="https://strongtoweronline.com/ai-consulting"
LABEL org.opencontainers.image.source="https://github.com/stjmelliott/freight-ai-governance-framework"
LABEL org.opencontainers.image.documentation="https://strongtoweronline.com/calculators/freight-ai-governance-scorecard"
LABEL org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY package.json LICENSE README.md ./
COPY src ./src
COPY bin ./bin
ENTRYPOINT ["node", "bin/cli.mjs"]
