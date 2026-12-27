# Database setup

1. Open pgAdmin.
2. Create a database named `parcelrakshak`.
3. Select the `parcelrakshak` database.
4. Open Query Tool.
5. Open `schema.sql`, copy its contents into Query Tool and execute it.
6. Update `backend/.env` with the same database name, PostgreSQL username and password.

The initial schema stores complaint submissions only. User accounts, evidence metadata, company responses, escalation history and audit logs will be added in later phases.
