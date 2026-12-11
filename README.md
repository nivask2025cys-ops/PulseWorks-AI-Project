# PulseWorks-AI — Internship CRUD Tasks

The original React/Vite application structure and existing landing, login and registration pages are retained. The employee CRUD feature is added as a separate API and frontend page. Task 3 has not been implemented.

## Employee CRUD included

- **Create:** `POST /api/employees`
- **Read all:** `GET /api/employees`
- **Read one:** `GET /api/employees/:id`
- **Update:** `PUT /api/employees/:id`
- **Delete:** `DELETE /api/employees/:id`

Employee fields: `name` (required), `email` (required and unique), `position`, and `department`.

## 1. Configure MongoDB and authentication

1. Open `server/.env.example` and copy it to `server/.env`.
2. Replace `MONGODB_URI` with your MongoDB Atlas connection string.
3. Set `JWT_SECRET` to a random secret of at least 32 characters.
4. In MongoDB Atlas, allow your development IP address under Network Access and create a database user.
5. Do not share or commit your real database password or JWT secret.

Example `server/.env`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://YOUR_USER:YOUR_PASSWORD@YOUR_CLUSTER/pulseworks?retryWrites=true&w=majority
CLIENT_ORIGIN=http://localhost:5173
JWT_SECRET=your_random_secret_at_least_32_characters_long
```

Registration and sign-in use MongoDB. Passwords are stored as bcrypt hashes. The API provides `POST /api/auth/register` and `POST /api/auth/login`.

## 2. Start the backend

Open a terminal in the `server` folder:

```bash
npm install
npm run dev
```

The API starts at `http://localhost:5000`. Check `http://localhost:5000/api/health`.

## 3. Start the frontend

Open a second terminal in the project root:

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Select **Employees** in the navigation or visit `/employees`.

## API examples

Create an employee:

```json
{
  "name": "Alex Morgan",
  "email": "alex@example.com",
  "position": "Software Engineer",
  "department": "Engineering"
}
```

The employee screen supports adding, listing, searching, editing, and deleting records. Duplicate email addresses and invalid IDs return clear API errors.

## Notes

- Frontend API base URL defaults to `http://localhost:5000/api`. Override it by creating a frontend `.env` file with `VITE_API_URL=http://localhost:5000/api`.
- Backend and frontend must both be running, and MongoDB Atlas must be reachable.
- Task 3 was intentionally left untouched.

## Cloudinary employee photos

Set these values in `server/.env`:

```env
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

The employee form accepts PNG or JPG images up to 5 MB. Images are uploaded to the `pulseworkai/employees` Cloudinary folder. Replacing or deleting an employee photo removes the previous Cloudinary asset.

## Install and run

Use Node.js 20.19+ (or 22.12+) and MongoDB.

1. In the project root, run `npm install`.
2. In `server/`, copy `.env.example` to `.env` and fill in your MongoDB URI, a JWT secret of at least 32 characters, and any optional service keys.
3. In `server/`, run `npm install`.
4. Start the API from `server/` with `npm run dev`.
5. Start the frontend from the project root with `npm run dev`.

The API uses Socket.IO on the same port as Express. Authenticated browser sessions receive persisted notifications at `/api/notifications` and live `notification:new` events. Deleting tasks, projects, teams, employees, or user accounts creates a notification for relevant administrators/HR users; task assignees also receive task notifications when their account is linked to an employee record.

Never commit `server/.env`. The supplied `.env.example` contains placeholders only.

## Added modules and setup notes

### Projects
- Open `/projects` to create, view, update, search, and delete projects.
- Project creation requires an active team. Admin/HR/Manager roles can create and update; only Admin can delete.

### Document Q&A (RAG)
- Open `/documents` to upload a text-based PDF and ask questions against indexed workspace documents.
- API endpoints: `POST /api/files/upload`, `GET /api/files`, `DELETE /api/files/:id`, and `POST /api/document-qa/ask`.
- PDF text is parsed, split into overlapping chunks, embedded with Gemini `gemini-embedding-001`, and stored in Pinecone. Queries include a Pinecone metadata filter for `tenantId`.
- Existing accounts without an explicit `tenantId` are isolated to their own user ID. To share a tenant across users, assign the same trusted `tenantId` to those users through a controlled administrative process.
- Create a Pinecone dense-vector index using cosine similarity and **3072 dimensions** to match the Gemini embedding output.
- Add `PINECONE_API_KEY` and `PINECONE_INDEX` to `server/.env` and Render environment variables. Existing `GEMINI_API_KEY` and Cloudinary credentials are also required.
- Only PDF text is indexed; scanned image-only PDFs need OCR, which is not included.

### Security and CI
- Helmet security headers, strict configured CORS origin with credentials, JWT HttpOnly cookie support, and AI/document-question rate limits are configured.
- The bearer-token flow is retained for compatibility with existing screens; migrating all existing frontend session-token storage to cookie-only auth remains a required security hardening step before treating the app as fully HttpOnly-cookie-only.
- GitHub Actions workflow: `.github/workflows/ci.yml`. Add a repository secret named `SNYK_TOKEN` to enable Snyk scanning.
- Backend tests are configured with Jest. Run `npm install` in both the repository root and `server`, then `npm test` from `server`.

### Local setup
1. Copy `server/.env.example` to `server/.env` and fill in valid credentials locally. Never commit `.env`.
2. In the repository root run `npm install` and `npm run dev`.
3. In `server` run `npm install` and `npm start`.
4. Configure `VITE_API_URL` to the backend API base URL when deploying the frontend.

The application still requires live provider credentials, a correctly configured Atlas database, a Pinecone index, Cloudinary configuration, and deployment-specific environment settings. Those external services cannot be provisioned or verified from this source archive alone.
