# The engine build of web/deploy/cloud-engine.sh: the Mac's tools (Homebrew emscripten 7.0.0, capstone 5.0.7 in the
# recompiler's Python), so a build of the same commit is the same engine to the byte (checked on 5 December 2026
# against the live engines of 1b4057b2). Change the versions here and on the Mac together.
FROM emscripten/emsdk:7.0.0
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends ninja-build python3-venv >/dev/null \
    && rm -rf /var/lib/apt/lists/*
# The session's proxy CA (empty elsewhere), for pip and for Emscripten's download of its SDL2 port.
COPY ca.crt /usr/local/share/ca-certificates/session-proxy.crt
RUN update-ca-certificates >/dev/null 2>&1; python3 -m venv /venv \
    && PIP_CERT=/etc/ssl/certs/ca-certificates.crt /venv/bin/pip -q install capstone==5.0.7
ENV SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt REQUESTS_CA_BUNDLE=/etc/ssl/certs/ca-certificates.crt
