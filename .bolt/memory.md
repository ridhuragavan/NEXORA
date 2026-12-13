# Project memory

## Product intent & audience

- FlowPilot AI — Intelligent Office Automation System: enterprise SaaS frontend for automating office email/request handling.
- Target users: corporate office staff in Dubai/UAE; corporate, professional context.
- Frontend-only deliverable with realistic mock/sample data; no backend, API, auth, or database yet.
- Goal: feel like a real operational product, not a static template.

## Brand personality & voice

- Premium, modern, professional enterprise SaaS.
- Confident and operational; UAE/Dubai corporate office context reflected in sample data.

## Visual design & UX direction

- Dark navy sidebar; white/light gray workspace background.
- Blue and violet accent colors.
- Professional typography (Inter); clean spacing/alignment.
- Subtle shadows and borders; avoid excessive rounded cards or unnecessary decoration.
- Responsive desktop layout with collapsible mobile sidebar.
- KPI cards, modern charts, data tables, slide-in detail drawer.
- Icons via lucide-react; styling via Tailwind CSS; imports via `@/` path alias to `src/`.
- Reusable UI primitives (badges, cards, charts) for consistency.

## Decisions, constraints & rationale

- No Supabase/backend wiring; all interactions handled via React state with mock data.
- Pages: Dashboard, Request Inbox (table + detail drawer), Workflows (cards + detail), Activity Logs (table), Settings (UI-only).
- Sidebar nav routes: Dashboard, Request Inbox, Workflows, Activity Logs, Settings.
- Dashboard KPIs: Total Requests Processed, Pending Approvals, Urgent Requests, Automation Success Rate; plus processed chart, categories chart, recent activity, system status, pending approvals.
- Request Inbox columns: Request ID, Requester name, Email, Subject, Category, Priority, Received date, Status; with search + category/priority/status filters + pagination.
- Sample request categories: customer complaints, invoice processing, refund requests, order status enquiries, HR leave requests, supplier enquiries (12 Dubai-based samples).
- Request Details: original email, AI summary + confidence, classification, extracted customer info, order/invoice IDs when applicable, urgency, editable suggested response, Approve/Reject/Edit; approve/reject update UI and pending badge.
- Workflows: Email Classification, Invoice Data Extraction, Customer Request Processing, Urgent Request Detection; each with status, executions, success rate, last executed, and detail view with pipeline steps.
- Activity Logs: Execution ID, Workflow, Trigger, Status (success/failed/processing), Processing time, Timestamp; searchable with status toggle.
- Settings sections: AI Model Configuration, Email Automation Settings, Notification Settings, Approval Rules, System Preferences; toggles/selects work via local state with save confirmation.
- One system status service intentionally shown as "degraded" for realism.

## Open questions & assumptions

- Backend, auth, and persistence deferred; assume not required for this phase.
- Chart implementation assumed custom/SVG (no chart package installed) unless user requests otherwise.
- Accessibility details beyond standard semantic markup not yet specified.
- Internationalization/localization (Arabic) not implemented; assumed English UI for now.