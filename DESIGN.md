# DESIGN.md — Sovereign Chancery Visual System (`JERMChart-Enterprise`)

> **Surface Mode:** `Operate` (Fiduciary Trust Governance, Structure Charting, Secure Document Vault, Zero-Egress Ingestion, and Grounded Research / Agent Harness)
> **Authority:** Extracted from incumbent `frontend/client/src/styles/theme.css`, `frontend/src/index.css`, and validated visual design decisions (2026-12-08).

---

## 1. Visual Identity & Aesthetic Principles

**Sovereign Chancery** communicates institutional precision, legal provenance, and unmistakable security boundaries. It avoids consumer-SaaS softness (no oversized rounded pills, no floating chat bubbles, no decorative gradients or drop-shadow noise).

1. **Security State Is Never Subtle:** Trust scope locks, external egress warnings, and `READ_ONLY` boundaries use explicit semantic color + iconography + `1px` borders in persistent chrome.
2. **Architectural Geometry:** `rounded-sm` (`2px–4px`) across panels, cards, inputs, badges, and buttons. Separation is achieved through `1px` hairline borders (`--border-subtle`, `--border-strong`) and surface stepping rather than heavy drop shadows.
3. **High-Density Operate Typography:** Compact `text-xs` (`12px`) body and controls, `11px` semibold micro-badges, `font-chancery` (`letter-spacing: -0.015em`) on headings, and `font-tabular` (`tabular-nums lining-nums`) on every count, score, timestamp, chunk index, latency, and page number.

---

## 2. Color Tokens (Light & Dark Modes)

Defined in `frontend/client/src/styles/theme.css`:

| Semantic Role | CSS Token | Light Mode | Dark Mode (`[data-theme="dark"]`) | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **App Ground** | `--surface-bg` | `#f8fafc` | `#07090e` | Page background, recessed inputs |
| **Primary Panel** | `--surface-panel` | `#ffffff` | `#0c1017` | Headers, side panes, modals, main containers |
| **Card Surface** | `--surface-card` | `#f1f5f9` | `#101622` | Stacked job cards, query strips, neutral badges |
| **Hover Surface** | `--surface-hover` | `#e2e8f0` | `#151d2d` | Interactive row/button hover |
| **Hairline Border** | `--border-subtle` | `#e2e8f0` | `#1e2638` | Card borders, section dividers, table rules |
| **Strong Divider** | `--border-strong` | `#cbd5e1` | `#2d374d` | Pane splitters, focused input borders |
| **Primary Ink** | `--text-primary` | `#0f172a` | `#f8fafc` | Headings, document titles, grounded answers |
| **Secondary Ink** | `--text-muted` | `#475569` | `#94a3b8` | Metadata, helper copy, tool step disclosures |
| **Tertiary Ink** | `--text-dim` | `#64748b` | `#64748b` | Timestamps, inactive placeholders |
| **Sovereign Gold** | `--accent-primary` | `#b45309` | `#d97706` | Primary CTAs, active tabs, active citation rail, Tier-2 approval frames |
| **Gold Hover** | `--accent-primary-hover` | `#92400e` | `#f59e0b` | Primary CTA hover |
| **Gold Foreground** | `--accent-primary-fg` | `#ffffff` | `#07090e` | High-contrast label on gold buttons |
| **Interactive Link** | `--accent-link` | `#0284c7` | `#38bdf8` | Citation chips `[1]`, `Jump to p.X` links |
| **Success / Local** | `--status-success` | `#059669` | `#10b981` | `Zero-Egress Local`, `INDEXED`, `ACTIVE`, `READ_WRITE` |
| **Warning / Egress** | `--status-warning` | `#d97706` | `#f59e0b` | `NEEDS_VISION_APPROVAL`, `External LLM Active`, `SUPERSEDED`, `READ_ONLY` |
| **Danger / Refusal** | `--status-danger` | `#e11d48` | `#f43f5e` | `FAILED` jobs, access denials, `Insufficient Evidence` refusals |

---

## 3. Surface-Specific Visual Blueprints

### 3.1 Dedicated Ingestion Page (`DocumentIngestionView`)
- **Top Security Bar:** Full-width `--surface-panel` strip (`1px` bottom border) holding the role-filtered Target Corpus dropdown, Emerald `Zero-Egress Pipeline` pill, and Admin-only Blue/Green Embedding Profiles toggle.
- **Ingestion Queue — Stacked Job Cards:**
  - Each job renders as an individual `bg-surface-card` `rounded-sm` card with `1px` `--border-subtle` border and `p-3.5` padding.
  - **Header Row:** Document Title (`font-semibold text-xs text-text-primary`), Document Family micro-badge, and Pipeline Stage pill (`QUEUED` / `PARSING` / `EMBEDDING` / `INDEXED` / `NEEDS_VISION_APPROVAL` / `FAILED`).
  - **Progress Track:** Thin (`h-1.5`) full-width 4-stage track (`Queue → Parse → Embed → Index`) in `--border-subtle` filled with `--status-success` (complete) or `--accent-primary` (in-flight).
  - **Metadata Footer:** `font-tabular text-[11px] text-text-muted` row showing target corpus, effective date, chunk count, and updated timestamp.
  - **Per-Document Egress Gate Callout (`NEEDS_VISION_APPROVAL`):** Embedded amber-tinted strip (`border-amber-300 bg-amber-50` light / `border-amber-700/60 bg-amber-950/40` dark) directly inside the card explaining the local Docling scan diagnostic with a clear **`Review Egress Gate`** button opening `VisionApprovalModal`.

### 3.2 Citation Verification & PDF Provenance Pairing
- **Interactive Citation Chips (`[1]`, `Jump to p.X`):** Compact `rounded-sm` micro-badges styled with `--accent-link` text and subtle sky border (`font-tabular`).
- **Active Citation Rail:** Selecting a result card or inline citation chip pins a **`2px` Sovereign Gold (`--accent-primary`) left border** onto the active source card so the officer never loses place during verification.
- **PDF Canvas Highlight (`SandboxedDocumentViewer`):**
  - Renders a warm **Legal Highlighter Gold** translucent overlay (`rgba(217, 119, 6, 0.18)` fill + `1.5px solid #d97706` frame) over the normalized bounding box on the rendered PDF.js canvas.
  - Paired with a slim top provenance bar inside the viewer showing: Corpus Badge (`Trust Vault` emerald vs `Org Reference` slate), Lifecycle Pill (`ACTIVE` emerald vs `SUPERSEDED` amber), Document Title, and `Clause / Page X` (`font-tabular`).

### 3.3 Unified `KnowledgeHarness` & Chart Side Pane (`Structured Chancery Dossier`)
- **Docking & Separation (`ChartKnowledgePane`):**
  - `420px` right-hand dock mounted flush on `--surface-panel` with a crisp `1px` `--border-strong` left divider beside `<ClientApp />` — zero drop-shadow over the React Flow canvas.
  - Top `ScopeSecurityHeader` displays the locked `Trust: <Name> + Org Reference` pill (with lock icon) and the `Zero-Egress Local` / `External LLM Active` pill.
- **Agent / Q&A Thread (No Chat Bubbles):**
  - Full-width structured dossier blocks separated by `1px` `--border-subtle` horizontal rules.
  - **User Query Strip:** Compact `--surface-card` bar (`px-3 py-2 text-xs font-medium`) at the top of each turn.
  - **Grounded Answer Body:** Clean readable prose (`text-xs leading-relaxed text-text-primary`) with inline clickable Sky `[1]` citation chips. Never renders raw HTML.
  - **Insufficient Evidence Refusal:** Rose-bordered structured alert block stating no supporting clause was found in the active scope.
  - **Tier-1 Read-Only Tool Steps:** Muted collapsible disclosure rows (`▸ Searched Trust Vault · 4 chunks · 180ms`, `font-tabular text-[11px] text-text-muted`).
  - **Tier-2 Mutating Proposals (Future Agent Harness):** Framed **Sovereign Gold** (`border-accent-primary/60 bg-surface-card`) approval card with a structured diff preview and explicit **`Approve & Apply`** / **`Reject`** buttons. When `chartPermission === 'READ_ONLY'`, approval controls are visibly disabled with an amber `Read-Only — Approval Disabled` lock badge.
