# Architecture

```mermaid
flowchart TD
  A[React client] --> B[Express REST API]
  B --> C[JWT authentication and role checks]
  C --> D[Database access and transactions]
  D --> E[PostgreSQL or local PGlite]
```

The client renders forms, charts and inventory views. Express serves the compiled frontend and API. Database transactions protect stock changes. Workspace IDs scope business records. The server checks roles independently of the UI.
