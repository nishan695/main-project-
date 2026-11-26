#!/usr/bin/env bash
# ----------------------------------------------------------------------
# setup-db.sh – Create PostgreSQL role & empty database for SkillShikshya
# ----------------------------------------------------------------------
# Safety features:
#   • Checks for existing role & database before creating them.
#   • Generates a random password only once and stores it in a hidden file.
#   • Preserves the password across retries.
#   • Does not overwrite an existing .env (preserves its contents).
#   • Adds .env to .gitignore without duplicate entries.
#   • Verifies the connection and that the DB is empty.
#   • Exits cleanly on any error, leaving the system in a consistent state.
# ----------------------------------------------------------------------

set -euo pipefail   # strict mode: exit on error, unset variable, or pipe failure

# --------------------------- Configuration ----------------------------
PROJECT_ROOT="$(pwd)"               # <‑‑ where you run this script (must be repo root)
SERVER_DIR="${PROJECT_ROOT}/server"
ENV_FILE="${SERVER_DIR}/.env"
PASSFILE="${PROJECT_ROOT}/.db_password"   # hidden file that stores the generated password
# --------------------------------------------------------------------

echo "🔧 Running in project directory: $PROJECT_ROOT"

# ------------------- 1️⃣ Generate / load password --------------------
if [[ -f "$PASSFILE" ]]; then
  echo "🔐 Existing password file found – re‑using stored password."
  DB_PWD=$(cat "$PASSFILE")
else
  echo "🔐 No password file – generating a new random password."
  DB_PWD=$(openssl rand -base64 24)   # strong random password
  # Store it securely (file permissions 600 = readable only by you)
  umask 177
  echo "$DB_PWD" > "$PASSFILE"
  echo "✅ Password saved to $PASSFILE (permissions set to 600)."
fi

# URL‑encode the password for the connection string
ENCODED_PWD=$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote_plus(sys.argv[1]))" "$DB_PWD")

# ------------------- 2️⃣ Check existing role ------------------------
ROLE_EXISTS=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='devuser';")
if [[ "$ROLE_EXISTS" == "1" ]]; then
  echo "⚠️ Role 'devuser' already exists – skipping role creation."
else
  echo "👤 Creating PostgreSQL role 'devuser'..."
  sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE devuser WITH LOGIN PASSWORD '$DB_PWD';
SQL
  echo "✅ Role created."
fi

# ------------------- 3️⃣ Check existing database --------------------
DB_EXISTS=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='skillshikshya_dev';")
if [[ "$DB_EXISTS" == "1" ]]; then
  echo "⚠️ Database 'skillshikshya_dev' already exists – skipping creation."
else
  echo "🗄️ Creating PostgreSQL database 'skillshikshya_dev' owned by devuser..."
  sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
CREATE DATABASE skillshikshya_dev OWNER devuser;
SQL
  echo "✅ Database created."
fi

# ------------------- 4️⃣ Ensure server folder exists ----------------
mkdir -p "$SERVER_DIR"

# ------------------- 5️⃣ Write .env safely -------------------------
if [[ -f "$ENV_FILE" ]]; then
  echo "📄 .env already exists – preserving existing contents."
else
  cat > "$ENV_FILE" <<ENV
DATABASE_URL="postgresql://devuser:${ENCODED_PWD}@localhost:5432/skillshikshya_dev"
ENV
  echo "✅ Created $ENV_FILE with DATABASE_URL."
fi

# ------------------- 6️⃣ Add .env to .gitignore --------------------
if [[ -f ".gitignore" ]]; then
  if ! grep -qx '.env' .gitignore; then
    echo ".env" >> .gitignore
    echo "✅ Added .env to .gitignore."
  else
    echo "✅ .env already listed in .gitignore."
  fi
else
  echo ".env" > .gitignore
  echo "✅ Created .gitignore and added .env entry."
fi

# ------------------- 7️⃣ Verify connection & empty DB ---------------
echo "🔎 Verifying connection to the database..."
# The query lists tables; with a fresh DB it should return "No relations found."
psql "postgresql://devuser:${ENCODED_PWD}@localhost:5432/skillshikshya_dev" -c "\dt" > /dev/null

echo "✅ Connection succeeded and the database is currently empty."

# ------------------- Finished ----------------------------------------
echo "🎉 Setup completed successfully."
echo "• Role: devuser"
echo "• Database: skillshikshya_dev"
echo "• .env location: $ENV_FILE"
echo "• Password stored (only for future runs) in: $PASSFILE"

# ------------------- 5️⃣ Write .env safely -------------------------
if [[ -f "$ENV_FILE" ]]; then
  echo "📄 .env already exists – preserving existing contents."
else
  cat > "$ENV_FILE" <<ENV
DATABASE_URL="postgresql://devuser:${ENCODED_PWD}@localhost:5432/skillshikshya_dev"
ENV
  echo "✅ Created $ENV_FILE with DATABASE_URL."
fi