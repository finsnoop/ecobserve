#!/usr/bin/env bash

# EcobServe CapRover Deployment Script
# This builds the frontend and deploys it to CapRover
# Port options available: 8065, 8035, 8055, 8095

set -e

# ============================================
# CONFIGURATION - Update these for your setup
# ============================================
CAPROVER_APP="ecobserve"              # CapRover app name
BACKEND_HOST="154.66.199.105"            # Server's public IP (for API proxy)
BACKEND_PORT="8035"                     # Backend port on host
TAR_FILE="ecobserve-frontend.tar.gz"    # Deployment artifact name

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo ""
echo -e "${BLUE}🚀 EcobServe CapRover Deployment${NC}"
echo "================================="
echo ""

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# ============================================
# Preflight: CapRover CLI + password
# ============================================
# The CapRover password is prompted for (hidden) when CAPROVER_PASSWORD is not
# already set, verified before anything is built (three attempts), and cleared
# when the script exits.
CAPROVER_URL="${CAPROVER_URL:-https://captain.apps.datasqan.com}"
CAPROVER_PASSWORD="${CAPROVER_PASSWORD:-}"
trap 'unset CAPROVER_PASSWORD' EXIT

# Under sudo, PATH is reset and a caprover installed for the invoking user
# (npm global / nvm) is not found. Borrow that user's PATH entry for it.
case ":$PATH:" in *:/usr/local/bin:*) ;; *) export PATH="/usr/local/bin:$PATH" ;; esac
if ! command -v caprover >/dev/null 2>&1 && [ -n "${SUDO_USER:-}" ]; then
    USER_CAPROVER="$(sudo -u "$SUDO_USER" -i bash -c 'command -v caprover' 2>/dev/null || true)"
    if [ -z "$USER_CAPROVER" ]; then
        USER_CAPROVER="$(ls -1 /home/"$SUDO_USER"/.nvm/versions/node/*/bin/caprover \
            /home/"$SUDO_USER"/.npm-global/bin/caprover 2>/dev/null | tail -n 1 || true)"
    fi
    # node usually lives in the same bin dir as caprover (nvm), so add the dir.
    [ -n "$USER_CAPROVER" ] && export PATH="$(dirname "$USER_CAPROVER"):$PATH"
fi
command -v caprover >/dev/null 2>&1 || {
    echo -e "${RED}❌ caprover CLI not found. Install it (npm install -g caprover) or run without sudo.${NC}"
    exit 1
}

# Calls the CapRover CLI with the password in its environment, never on the
# command line (other users can read argv from the process list). stdin is
# closed so a rejected password fails instead of opening an interactive prompt.
caprover_cli() {
    CAPROVER_PASSWORD="$CAPROVER_PASSWORD" caprover "$@" --caproverUrl "$CAPROVER_URL" </dev/null
}

# Verifies the password, and that the app exists.
caprover_check() {
    local out
    if ! out="$(caprover_cli api --path /user/apps/appDefinitions --method GET --data '{}' 2>&1)"; then
        printf '%s\n' "$out" | grep -v -e DeprecationWarning -e trace-deprecation | tail -n 4 >&2
        return 1
    fi
    printf '%s' "$out" | grep -Eq "\"appName\": ?\"${CAPROVER_APP}\"" || {
        echo -e "${RED}❌ CapRover app '${CAPROVER_APP}' does not exist - create it in the dashboard first${NC}"
        exit 1
    }
}

attempt=1
while :; do
    if [ -z "$CAPROVER_PASSWORD" ]; then
        [ -t 0 ] || { echo -e "${RED}❌ CAPROVER_PASSWORD is not set and there is no terminal to prompt on${NC}"; exit 1; }
        read -rsp 'CapRover password: ' CAPROVER_PASSWORD
        echo
    fi
    [ -n "$CAPROVER_PASSWORD" ] || { echo -e "${RED}❌ A CapRover password is required to deploy${NC}"; exit 1; }
    echo -e "${YELLOW}🔐 Checking CapRover credentials (${CAPROVER_URL})...${NC}"
    if caprover_check; then
        echo -e "${GREEN}✅ CapRover password accepted; app ${CAPROVER_APP} found${NC}"
        echo ""
        break
    fi
    CAPROVER_PASSWORD=""
    if [ "$attempt" -ge 3 ] || [ ! -t 0 ]; then
        echo -e "${RED}❌ CapRover rejected the password (see the message above)${NC}"
        exit 1
    fi
    attempt=$((attempt + 1))
    echo -e "${YELLOW}⚠️  CapRover rejected the password; try again (attempt ${attempt} of 3)${NC}"
done

# Step 1: Clean previous builds
echo -e "${YELLOW}🧹 Cleaning previous builds...${NC}"
rm -rf dist
rm -f ~/"$TAR_FILE"

# Step 2: Fix permissions if node_modules was created by Docker/root
if [ -d "node_modules" ]; then
    echo -e "${YELLOW}🔧 Checking node_modules permissions...${NC}"
    if [ ! -w "node_modules" ]; then
        echo -e "${YELLOW}🔧 Fixing node_modules permissions...${NC}"
        sudo chown -R $(whoami):$(whoami) node_modules 2>/dev/null || rm -rf node_modules
    fi
fi

# Step 3: Install dependencies
echo -e "${BLUE}📦 Installing dependencies...${NC}"
npm install || { echo -e "${RED}❌ npm install failed${NC}"; exit 1; }

# Step 4: Generate version file for cache busting
echo -e "${BLUE}🔖 Generating version file...${NC}"
BUILD_TIMESTAMP=$(date +%s)
BUILD_TIME=$(date -u +"%Y-%m-%d %H:%M:%S UTC")
cat > public/version.json <<EOF
{
  "version": "${BUILD_TIMESTAMP}",
  "buildTime": "${BUILD_TIME}"
}
EOF
echo -e "${GREEN}✅ Version: ${BUILD_TIMESTAMP}${NC}"

# Step 5: Build the React/Vite project
echo -e "${BLUE}🔨 Building React frontend...${NC}"
npm run build || { echo -e "${RED}❌ Frontend build failed${NC}"; exit 1; }

# Step 6: Inject version into built index.html
echo -e "${BLUE}🔖 Injecting version into index.html...${NC}"
if [ -f "dist/index.html" ]; then
    sed -i.bak "s/BUILD_VERSION_PLACEHOLDER/${BUILD_TIMESTAMP}/g" dist/index.html
    rm -f dist/index.html.bak
    echo -e "${GREEN}✅ Version ${BUILD_TIMESTAMP} injected into index.html${NC}"
else
    echo -e "${YELLOW}⚠️  Warning: dist/index.html not found, skipping version injection${NC}"
fi

# Step 8: Navigate to dist folder
DIST_DIR="dist"
if [ ! -d "$DIST_DIR" ]; then
    echo -e "${RED}❌ Build output directory '$DIST_DIR' not found${NC}"
    exit 1
fi
cd "$DIST_DIR"

# Step 9: Create captain-definition for CapRover
echo -e "${YELLOW}📝 Creating captain-definition...${NC}"
cat <<EOF > captain-definition
{
  "schemaVersion": 2,
  "dockerfilePath": "./Dockerfile"
}
EOF

# Step 10: Create production Dockerfile
echo -e "${YELLOW}📝 Creating Dockerfile...${NC}"
cat <<EOF > Dockerfile
FROM nginx:stable-alpine
COPY . /usr/share/nginx/html
COPY ./nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
EOF

# Step 11: Create nginx configuration for SPA with API proxy
echo -e "${YELLOW}📝 Creating nginx.conf...${NC}"
cat <<EOF > nginx.conf
server {
    listen 80;
    server_name localhost;

    root /usr/share/nginx/html;
    index index.html index.htm;

    # Never cache index.html and version.json - always fetch fresh
    location = /index.html {
        add_header Cache-Control "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0";
        add_header Pragma "no-cache";
        add_header Expires "0";
        try_files \$uri =404;
    }

    location = /version.json {
        add_header Cache-Control "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0";
        add_header Pragma "no-cache";
        add_header Expires "0";
        try_files \$uri =404;
    }

    # Cache busting for versioned assets (Vite adds hash to filenames)
    # These can be cached forever because the hash changes when content changes
    location ~* ^/assets/ {
        expires 1y;
        access_log off;
        add_header Cache-Control "public, immutable";
    }

    # Frontend - React SPA with client-side routing
    # For all other routes, serve index.html (but don't cache it)
    location / {
        try_files \$uri \$uri/ /index.html;
        add_header Cache-Control "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0";
    }

    # API Proxy to backend
    location /api/ {
        proxy_pass http://${BACKEND_HOST}:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 300;
        proxy_connect_timeout 300;
    }



    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css text/xml text/javascript application/json application/javascript application/xml image/svg+xml;

    # Health check endpoint
    location = /health {
        access_log off;
        return 200 'OK';
        add_header Content-Type text/plain;
    }
}
EOF

# Step 12: Create deployment tarball
echo -e "${BLUE}📦 Packaging into ${TAR_FILE}...${NC}"
tar -czf ~/"$TAR_FILE" ./* || { echo -e "${RED}❌ Failed to create tar.gz${NC}"; exit 1; }

echo -e "${GREEN}✅ Tarball created at: ~/${TAR_FILE}${NC}"
echo ""

# Step 13: Deploy to CapRover
echo -e "${BLUE}🚀 Deploying to CapRover...${NC}"
caprover_cli deploy \
  --caproverApp "$CAPROVER_APP" \
  --tarFile ~/"$TAR_FILE"

echo ""
echo -e "${GREEN}✅ Deployment complete!${NC}"
echo -e "${BLUE}🌐 Visit: https://${CAPROVER_APP}.aidocumines.com${NC}"
echo ""

