# Contributing & Change Tracking

Thank you for maintaining **Meridian CRM**. To keep the platform reliable, auditable, and easy to roll back, follow this workflow on every change.

## Development Workflow

1. Create a snapshot in **Releases & Rollback** if making schema or data changes.
2. Make surgical, well-typed TypeScript changes.
3. Keep all Gemini AI calls server-side in `server.ts` using `ai.interactions.create`.
4. Whenever Firestore fields or collections change:
   - Update `firebase-blueprint.json`.
   - Update `firestore.rules`.
   - Run `npx eslint firestore.rules`.
   - Deploy rules before testing writes.
5. Verify both typechecking and production bundling:
   ```bash
   npm run lint
   npm run build
   ```

## Keeping Documentation Updated

Every meaningful change must update:
- **`CHANGELOG.md`**: Add a dated entry under `Added`, `Changed`, or `Fixed` with the version number.
- **`README.md`**: Update if user-facing capabilities or setup commands change.
- **`ARCHITECTURE.md`**: Update if routes, files, or Firestore collections are added/modified.
- **`DEPLOYMENT.md` / `INSTALL.md`**: Update if environment variables, ports, or scripts change.
