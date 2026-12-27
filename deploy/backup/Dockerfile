ARG RCLONE_IMAGE=rclone/rclone:1
FROM ${RCLONE_IMAGE} AS rclone

FROM postgres:18-alpine
ARG TARGETARCH
ARG AGE_VERSION=1.3.2
ARG AGE_SHA256_amd64=cbe24006683f8eb669266162894b9a522a1af52f2665fbc63a4bb032ed26ac10
ARG AGE_SHA256_arm64=6b8dc4333c53a5a57c9e5834e3a48f92605d7154014cd07269ff3327db5d37f4
ADD https://github.com/FiloSottile/age/releases/download/v${AGE_VERSION}/age-v${AGE_VERSION}-linux-${TARGETARCH}.tar.gz /tmp/age.tgz
RUN eval "sum=\$AGE_SHA256_${TARGETARCH}" \
  && echo "$sum  /tmp/age.tgz" | sha256sum -c - \
  && tar -xzf /tmp/age.tgz -C /usr/local/bin --strip-components=1 age/age age/age-keygen \
  && rm /tmp/age.tgz
COPY --from=rclone /usr/local/bin/rclone /usr/local/bin/rclone
COPY *.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/*.sh
HEALTHCHECK --interval=10m --start-period=2m CMD ["backup-recente.sh"]
ENTRYPOINT []
CMD ["agenda.sh"]
