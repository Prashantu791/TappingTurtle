# Tapping Turtle — HTML / CSS / JS + Java + MySQL Web App

Full-stack social media marketing agency web application built with:
- **Frontend:** Pure HTML5, CSS3, and modular Vanilla JavaScript (ES6+)
- **Backend:** Pure Core Java 17+ (`com.sun.net.httpserver.HttpServer` + JDBC)
- **Database:** MySQL 8.0+ (only one runtime dependency: official `mysql-connector-j`)

## Folder Structure
- `index.html`, `css/styles.css`, `js/main.js`, `js/forms.js` — Public agency website (leads, case studies, services, review capture)
- `admin.html`, `js/admin.js` — Protected Admin Console (view/update leads, approve/reject reviews)
- `assets/tapping-turtle-logo.png`, `assets/favicon.png` — Clean circular transparent logo
- `backend/src/in/tappingturtle/` — Pure Java server (`App`, `Config`, `SecurityUtil`, `JsonUtil`, `Database`, `StaticFileHandler`, `ApiHandler`, `HashPasswordCli`)
- `database/schema.sql` — MySQL tables (`leads`, `reviews`, `admin_users`, `admin_sessions`)
- `database/seed.sql` — Optional sample approved reviews
- `pom.xml` — Maven build config (only `mysql-connector-j` dependency)
- `SECURITY.md` — Full security architecture summary

## 1. Setup MySQL Database
```sql
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

## 2. Configure Environment Variables (PowerShell)
```powershell
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "3306"
$env:DB_NAME = "tapping_turtle"
$env:DB_USER = "root"
$env:DB_PASSWORD = "YOUR_MYSQL_PASSWORD"
$env:TT_IP_SALT = "CHANGE_TO_A_RANDOM_LONG_SECRET"
$env:TT_ADMIN_USER = "admin"
$env:TT_ADMIN_PASSWORD = "YOUR_STRONG_ADMIN_PASSWORD"
```
*(In production behind HTTPS, also set `$env:TT_COOKIE_SECURE = "true"`.)*

## 3. Run the Java Server (Pick Either Option)

### Option A — Maven
```powershell
mvn compile exec:java
```

### Option B — Pure `javac` + `java` (no Maven required)
Download `mysql-connector-j-8.4.0.jar` into `lib/` and run:
```powershell
javac -cp "lib/mysql-connector-j-8.4.0.jar" -d backend/out backend/src/in/tappingturtle/*.java
java -cp "backend/out;lib/mysql-connector-j-8.4.0.jar" in.tappingturtle.App
```

## 4. Open in Browser
- **Public Website:** `http://127.0.0.1:8080`
- **Admin Dashboard:** `http://127.0.0.1:8080/admin.html`
- **Health Check:** `http://127.0.0.1:8080/api/health`

## API Routes
- `GET /api/health` — DB connectivity check
- `POST /api/leads` — Save new lead to MySQL `leads`
- `GET /api/reviews?service=...` — Fetch ONLY approved reviews
- `POST /api/reviews` — Save new review with `status = 'pending'`
- `POST /api/admin/login` / `POST /api/admin/logout` / `GET /api/admin/me` — Session cookie auth
- `GET /api/admin/leads` / `PATCH /api/admin/leads` — Manage leads
- `GET /api/admin/reviews` / `PATCH /api/admin/reviews` — Approve / reject reviews
