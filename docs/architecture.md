# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Use the existing React Router routes and shared `src/api/client.ts` helper for every capability. Each route will own loading, empty, success, and accessible error states, while reusable rendering remains in small presentation components.
- Logic tier decision: Keep Express routes thin and put validation and aggregation behavior in explicit service functions under `backend/src/services`. Return JSON bodies with Mongoose cast errors translated into deliberate `400` or `404` responses rather than `500`s.
- Data tier decision: Define required fields and defaults in Mongoose schemas under `backend/src/models`, then use the shared database configuration and stable demo upserts from `backend/src/scripts/seed.ts`.
- Activity tracking approach: Validate `userId` and `teamId` as object IDs and confirm both referenced records exist before creating an activity. Let services compute positive points and set `occurredAt`, while Mongoose enforces the activity fields.
- Team management approach: Require `name` and `mascot` in the Team schema and API contract. Default `members` to an empty array, accept submitted member IDs, and preserve submitted `name` and `mascot` in create/list responses.
- Leaderboard approach: Aggregate Activity points by team, join names from Team records, sort descending by `totalPoints`, and assign a 1-based rank to each returned entry.
- Workout suggestions approach: Match the requested email to a User, infer the user's focus from their fitness goal or recent Activity types, and rank seeded Workout records by matching focus. Return a `404` for unknown users and explain the selected workout with a reason.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`  
  Run after model and seed changes. Failures indicate missing Mongoose required fields/defaults or non-idempotent seed behavior that does not preserve unrelated records and user-team memberships.
- API command: `npm run test:api --prefix octofit-tracker/backend`  
  Run after implementing routes and services. Failures indicate contract, validation, ID handling, aggregation, or workout-matching defects. Invalid requests should fail with deliberate `4xx` responses, never cast-error `500`s.
- Frontend command: `npm test --prefix octofit-tracker/frontend`  
  Run after wiring the API client and routes. Failures indicate missing fetch behavior, incorrect response rendering, or absent loading/empty/error accessibility states.
- Backend build command: `npm run build --prefix octofit-tracker/backend`  
  Run after API implementation to verify Express and TypeScript compilation. Failures indicate type or module integration errors in backend code.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`  
  Run after presentation implementation to verify React, routing, and Vite compilation. Failures indicate frontend type or bundle integration errors.
