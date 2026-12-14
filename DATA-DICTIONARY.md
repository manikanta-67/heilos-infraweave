# Data dictionary — schema version 1

## Workspace

| Field | Type | Meaning |
|---|---|---|
| `app` | string | Must be `HEILOS InfraWeave`. |
| `schemaVersion` | integer | Workspace schema version; currently `1`. |
| `createdAt`, `updatedAt` | ISO-8601 string | Workspace timestamps. |
| `reports` | array | Civic issue reports. |
| `assets` | array | Public asset records. |
| `departments` | array | Local team directory. |
| `workOrders` | array | Local maintenance coordination records. |
| `settings` | object | Local appearance settings. |
| `auditLog` | array | Recent local operation notes. |

## Report

Core fields include `id`, `title`, `description`, `category`, `severity` (1–5), `impact` (`safety`, `health`, `accessibility`, `environment`), `affectedPopulation`, `ward`, `neighborhood`, `location`, optional `lat` and `lng`, `assetId`, `departmentId`, `status`, `createdAt`, `resolvedAt`, `recurrenceCount`, `evidence`, `maintenanceHistory`, `resolutionDetails`, and `verificationNotes`.

Allowed workflow statuses are `Reported`, `Under Review`, `Assigned`, `In Progress`, `Awaiting Verification`, and `Resolved`.

## Evidence

An evidence entry stores an application-generated `id`, original file name (limited for display), compressed MIME type, Base64 `data` URL, output width/height, estimated encoded byte size, and creation time. Photo records are embedded in the JSON workspace export.

## Asset

Asset records store `id`, `name`, `category`, `ward`, `condition`, `inspectionDate`, `location`, and optional maintenance history.

## Department

Department records store `id`, `name`, and `responsibility` text.

## Work order

Work orders store `id`, linked `reportId`, `departmentId`, optional `assignedTeam`, `targetDate`, `status`, local notes, and creation/update timestamps. A work-order completion does not mean that the linked report's resolution has been verified.
