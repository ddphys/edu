#!/usr/bin/env bash
# Первичная настройка VPS (Ubuntu 24.04) под сайт edu: защита, Nginx, Node.js 22, PostgreSQL,
# пользователь для автодеплоя. Запускать один раз от root:  bash setup-server.sh
# Скрипт можно запускать повторно — уже сделанное он пропускает.
#
# HTTPS (Let's Encrypt) здесь НЕ выпускается: сертификат выдаётся только после того,
# как DNS домена указывает на этот сервер. Команда для этого шага напечатана в конце.
set -euo pipefail

DOMAIN="ddphys.ru"
OLYMP_DOMAIN="olymp.ddphys.ru"
WEB_ROOT="/var/www/edu"
OLYMP_ROOT="/var/www/olymp"
DB_NAME="edu"
DB_USER="edu"
DEPLOY_USER="deploy"

if [ "$(id -u)" -ne 0 ]; then
  echo "Запустите от root (sudo -i)" >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

echo "==> 1/8 Обновление системы и установка пакетов"
apt-get update -y
apt-get upgrade -y
apt-get install -y ufw fail2ban nginx postgresql unattended-upgrades \
  certbot python3-certbot-nginx curl ca-certificates gnupg rsync

echo "==> 2/8 Swap 2 ГБ (если ещё нет)"
if ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo 'vm.swappiness=10' > /etc/sysctl.d/99-swappiness.conf
  sysctl -p /etc/sysctl.d/99-swappiness.conf
fi

echo "==> 3/8 Firewall: открыты только 22, 80, 443"
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "==> 4/8 Защита SSH и автообновления безопасности"
# Вход по паролю отключаем ТОЛЬКО если у root уже есть SSH-ключ: иначе можно запереть себя.
# Имя файла начинается с 00: sshd берёт первое найденное значение, а в образах Ubuntu бывает
# 50-cloud-init.conf с «PasswordAuthentication yes», который иначе перебил бы наш запрет.
rm -f /etc/ssh/sshd_config.d/99-hardening.conf
if [ -s /root/.ssh/authorized_keys ]; then
  cat > /etc/ssh/sshd_config.d/00-hardening.conf <<'EOF'
PasswordAuthentication no
PermitRootLogin prohibit-password
EOF
  systemctl reload ssh
  echo "    Вход по паролю по SSH отключён (есть ключ в /root/.ssh/authorized_keys)."
else
  echo "    ВНИМАНИЕ: у root нет SSH-ключа, вход по паролю оставлен. Добавьте ключ и запустите скрипт снова."
fi
systemctl enable --now fail2ban
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> 5/8 Node.js 22"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" != "22" ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

echo "==> 6/8 PostgreSQL: база и пользователь"
DB_FILE="/root/edu-db.txt"
if [ ! -f "$DB_FILE" ]; then
  DB_PASS="$(openssl rand -hex 24)"
  sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
CREATE USER ${DB_USER} WITH PASSWORD '${DB_PASS}';
CREATE DATABASE ${DB_NAME} OWNER ${DB_USER};
SQL
  umask 077
  echo "postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:5432/${DB_NAME}" > "$DB_FILE"
  echo "    Строка подключения сохранена в ${DB_FILE} (виден только root)."
else
  echo "    ${DB_FILE} уже есть, базу не трогаю."
fi
# PostgreSQL слушает только localhost (по умолчанию так и есть) — наружу не торчит.

echo "==> 7/8 Пользователь для автодеплоя и папки сайта"
id "$DEPLOY_USER" >/dev/null 2>&1 || adduser --disabled-password --gecos "" "$DEPLOY_USER"
mkdir -p "$WEB_ROOT" "$OLYMP_ROOT"
chown -R "$DEPLOY_USER":"$DEPLOY_USER" "$WEB_ROOT" "$OLYMP_ROOT"
[ -f "$WEB_ROOT/index.html" ] || echo "<h1>edu: сервер настроен, сайт ещё не выложен</h1>" > "$WEB_ROOT/index.html"
[ -f "$OLYMP_ROOT/index.html" ] || echo "<h1>olymp: сервер настроен, сайт ещё не выложен</h1>" > "$OLYMP_ROOT/index.html"
chown "$DEPLOY_USER":"$DEPLOY_USER" "$WEB_ROOT/index.html" "$OLYMP_ROOT/index.html"

# Ключ для GitHub Actions: пара создаётся один раз, приватную часть нужно скопировать в секрет репозитория.
KEY="/root/deploy_key"
if [ ! -f "$KEY" ]; then
  ssh-keygen -t ed25519 -N "" -C "github-actions-deploy" -f "$KEY"
  install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
  cat "$KEY.pub" >> "/home/$DEPLOY_USER/.ssh/authorized_keys"
  chown "$DEPLOY_USER":"$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh/authorized_keys"
  chmod 600 "/home/$DEPLOY_USER/.ssh/authorized_keys"
fi

echo "==> 8/8 Nginx"
# gzip on; уже включён в основном конфиге Ubuntu, здесь только настройки сжатия
cat > /etc/nginx/conf.d/edu-gzip.conf <<'EOF'
gzip_comp_level 5;
gzip_min_length 512;
gzip_types text/plain text/css application/javascript application/json image/svg+xml;
EOF

cat > /etc/nginx/sites-available/edu <<EOF
# Закрываем доступ по голому IP и чужим доменам
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;
    return 444;
}

# www -> основной домен
server {
    listen 80;
    listen [::]:80;
    server_name www.${DOMAIN};
    return 301 http://${DOMAIN}\$request_uri;
}

server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN};
    root ${WEB_ROOT};
    index index.html;

    # Файлы с хэшем в имени кэшируем надолго, остальное всегда перепроверяем.
    # Кэш задаётся через expires, а не add_header: add_header внутри location отменил бы
    # заголовки безопасности, заданные ниже на уровне server.
    location /assets/ {
        expires 1y;
        try_files \$uri =404;
    }
    location / {
        expires -1;
        try_files \$uri \$uri/ /index.html;
    }

    # Заготовка под бэкенд (появится позже): всё, что начинается с /api/, уйдёт в Node на порт 3000
    # location /api/ {
    #     proxy_pass http://127.0.0.1:3000;
    #     proxy_set_header Host \$host;
    #     proxy_set_header X-Real-IP \$remote_addr;
    #     proxy_set_header X-Forwarded-Proto \$scheme;
    #     client_max_body_size 20m;
    # }

    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options SAMEORIGIN always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
}

server {
    listen 80;
    listen [::]:80;
    server_name ${OLYMP_DOMAIN};
    root ${OLYMP_ROOT};
    index index.html;
    location / {
        expires -1;
        try_files \$uri \$uri/ /index.html;
    }
}
EOF
ln -sf /etc/nginx/sites-available/edu /etc/nginx/sites-enabled/edu
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable --now nginx
systemctl reload nginx

IP="$(curl -fsS -4 https://ifconfig.me || echo '<IP сервера>')"
cat <<EOF

================ ГОТОВО ================
Проверьте с компьютера: http://${IP}/ не откроется (сервер отвечает только по доменам),
поэтому проверка идёт после переключения DNS.

СЛЕДУЮЩИЕ ШАГИ
1) Приватный ключ для автодеплоя (скопируйте ВЕСЬ вывод, включая строки BEGIN/END,
   в GitHub: Settings -> Secrets and variables -> Actions -> VPS_SSH_KEY):
       cat ${KEY}
   После копирования удалите ключ с сервера:  shred -u ${KEY}
2) Строка подключения к базе (понадобится бэкенду): ${DB_FILE}
3) Переключите DNS на Рег.ру:  A @, A www  ->  ${IP}   (A olymp — когда olymp переедет сюда)
4) Когда DNS обновится, выпустите HTTPS-сертификаты (olymp добавить через -d, когда переедет):
       certbot --nginx -d ${DOMAIN} -d www.${DOMAIN} \\
         --redirect --agree-tos -m ВАШ_EMAIL --no-eff-email
EOF
