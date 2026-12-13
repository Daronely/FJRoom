#!/bin/sh
# POSIX sendmail replacement for isolated local tests only.
set -eu
umask 077
: "${FJ_MAIL_DIR:?Set a private local mail directory}"
cat > "$(mktemp "$FJ_MAIL_DIR/message.XXXXXXXX")"
