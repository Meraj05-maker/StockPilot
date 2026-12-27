# Security notes

The application uses bcrypt password hashing, JWT authentication, role checks, workspace scoping, rate limiting, and recovery codes. Production requires a strong JWT secret and TLS-enabled PostgreSQL connection. Never commit credentials or recovery codes.

This is a portfolio project, not a certified production security system. Before commercial use, add verified email ownership, review abuse controls, backups, dependency vulnerabilities and operational security. Report vulnerabilities privately to the repository owner rather than posting credentials in public issues.
