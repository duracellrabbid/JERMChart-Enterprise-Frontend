# JERMChart Enterprise Frontend Web Portal

> Secure, multi-tenant React 19 web portal for institutional structure modeling and fiduciary governance.

---

## 1. Project Overview

The JERMChart Enterprise Frontend provides an institutional-grade web interface wrapping the zero-telemetry visual diagramming canvas (`frontend/client/`, git submodule). Built with **React 19**, **TypeScript 5.9**, **Tailwind CSS 4**, and **Vite 8**, it integrates enterprise authentication, governance modals, RBAC permission locks, and encrypted cloud synchronization.

### Architectural Highlights

#### 1. Zero-Telemetry Submodule Integration
- The core visual diagramming canvas resides under `frontend/client/` as an isolated submodule.
- **Enterprise Shell Embedding**: The enterprise portal embeds the editor within `EnterpriseChartWorkspace.tsx`.
- **Reactive Store Locks**:
  - `isReadOnly`: Automatically disables canvas node dragging, toolbar mutation buttons, and structural edits when the authenticated user holds only `READ_ONLY` permission on a chart.
  - `allowJsonBackup`: Restricts raw diagram JSON file export exclusively to tenant administrators, preventing unauthorized bulk exfiltration of sensitive trust and holding structures.
- **Extension Slots**: Cleanly mounts enterprise navigation, breadcrumbs, version indicators, and save status within the canvas layout without modifying submodule core logic.

#### 2. Key Pages & Components
- **`LoginPage`**: Corporate domain-aware passwordless login initiating scanner-safe Magic Link requests.
- **`MfaChallengePage`**: Mandatory RFC 6238 TOTP two-factor challenge supporting vector SVG QR code authenticator scanning, 6-digit verification codes, and emergency Argon2id backup code recovery.
- **`EnterpriseDashboard`**: High-performance metadata dashboard displaying institutional charts, entity counts, member access badges, and creation controls.
- **`AdminTeamModal`**: Administrative governance interface enforcing the hard quorum cap of **3 Administrators** per tenant, supporting user role updates and account suspensions.
- **`ManageChartAccessModal`**: Per-chart permission management modal allowing administrators to grant `READ_WRITE` or `READ_ONLY` access to team members.
- **`EnterpriseChartWorkspace`**: Full-screen canvas workspace managing chart loading, two-stage envelope decryption, automatic dirty state detection, and optimistic concurrency version tracking.

#### 3. Accessible Dialog System (`useAccessibleModal`)
- All enterprise modal dialogues and overlay surfaces utilize the `useAccessibleModal` hook:
  - **WAI-ARIA Conformance**: Enforces standard `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, and `aria-describedby` labeling.
  - **Focus Trapping**: Automatically traps keyboard navigation (Tab / Shift+Tab) within the active modal boundary and restores focus to trigger elements upon dismissal.
  - **Keyboard & Backdrop Safeguards**: Handles `Escape` key dismissal with safe guards that prevent premature closing or backdrop dismissal while asynchronous network mutations are in-flight.

#### 4. Enterprise State Hardening (`useEnterpriseStore`)
- **Optimistic Chart Summaries**: Employs optimistic UI caching (`buildOptimisticChartSummary`) for instantaneous dashboard feedback during chart creation.
- **Atomic Concurrency Handling**: Maps backend `409 Conflict` responses into user-friendly `VERSION_CONFLICT` indicators, preventing accidental overwrite of diagrams concurrently edited by team members.
- **Cognitive Complexity Discipline**: Decomposes store actions into single-purpose helper functions keeping cognitive complexity `< 15` per function.

#### 5. Prominent Environment Banner (`<EnvironmentBanner />`)
- Prominent top-edge banner rendered at the application root (`App.tsx`) across all views:
  - **Local Testing**: High-visibility amber banner indicating `LOCAL TESTING ENVIRONMENT — Non-Production Instance (Zero Telemetry)`.
  - **Staging**: Distinct purple banner indicating `STAGING ENVIRONMENT — Non-Production Instance (Zero Telemetry)`.
  - **Production**: Renders `null` (zero visual footprint).
  - Dynamically queries `/api/v1/system/environment` with graceful fallback to Vite environment configuration.

---

## 2. Prerequisites

Ensure your environment satisfies the following requirements:

- **Node.js**: `>= 22.0.0`
- **npm**: `>= 10.0.0`
- **Git Submodule**: `frontend/client/` initialized and updated (`git submodule update --init --recursive`)
- **Backend Service**: Running FastAPI backend at `http://localhost:8000` (provides `/api/*` endpoints)

---

## 3. Local Development Setup

### 1. Install Dependencies
Dependencies must be installed in both the submodule and the outer frontend shell:

```bash
# 1. Install submodule dependencies
npm --prefix client install

# 2. Install outer web portal dependencies
npm install
```

### 2. Configure Environment Variables
Copy the sample environment file to `.env`:
```bash
cp .env.sample .env
```

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `VITE_PORT` | `5173` | Vite development server port. |
| `VITE_API_PROXY_TARGET` | `http://localhost:8000` | Backend API target for Vite's `/api` reverse proxy. |

### 3. Run the Development Server
```bash
npm run dev
```
Vite will start the dev server at `http://localhost:5173`.
All requests to `/api/*` are configured in `vite.config.ts` to automatically proxy to `VITE_API_PROXY_TARGET` (`http://localhost:8000`).

### 4. Production Build
```bash
npm run build
```
This runs ESLint checks, TypeScript typechecking (`tsc`), and compiles the optimized production bundle into `dist/`.

---

## 4. Verification & Quality Gates

The frontend codebase is governed by strict code quality and coverage rules:

### Pre-Commit Gate (`verify:pre-commit`)
Enforces **ESLint 0 errors** (including SonarJS cognitive complexity `< 15` and linear ReDoS-free regular expressions) followed by **100% test coverage** via Vitest:

```bash
rtk npm run verify:pre-commit
```

Every module (including `App.tsx`, `main.tsx`, and state/API utilities) is covered with tests located in dedicated `__tests__/` folders.

### Pre-Push Gate (`verify:pre-push`)
Validates production build compilation and runs security dependency audits:

```bash
rtk npm run verify:pre-push
```

---

## 5. Directory Structure

```
frontend/
├── client/                     # Core visual diagramming canvas (submodule)
├── src/
│   ├── api/                    # Typed backend API client & error types
│   ├── components/             # Reusable enterprise UI components & modals
│   │   ├── common/             # Accessible modals & overlays (EnvironmentBanner, useAccessibleModal, VaultLoadingOverlay)
│   │   ├── AdminTeamModal.tsx
│   │   ├── ManageChartAccessModal.tsx
│   │   └── ...
│   ├── pages/                  # Route-level views
│   │   ├── LoginPage.tsx
│   │   ├── MfaChallengePage.tsx
│   │   ├── EnterpriseDashboard.tsx
│   │   └── EnterpriseChartWorkspace.tsx
│   ├── store/                  # Client-side session and auth state
│   ├── test/                   # Test utilities and global mock fixtures
│   ├── App.tsx                 # Top-level router and auth guard
│   └── main.tsx                # React 19 DOM entrypoint
├── __tests__/                  # Unit and integration test suites (100% coverage)
├── vite.config.ts              # Vite configuration with proxy and Tailwind 4
└── package.json                # Dependencies, scripts, and quality gates
```
