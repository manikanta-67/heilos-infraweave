# Privacy and data handling

HEILOS InfraWeave's primary browser app is local-first. It stores records in `localStorage` on the current browser origin. It does not include a backend, authentication provider, database server, telemetry service, external maps, remote fonts, or external API integration.

Photographs are processed in the browser. The client accepts JPEG, PNG, and WebP image MIME types, applies an 8 MB pre-compression per-file limit, resizes the longest edge to at most 1,400 pixels, and encodes the result as JPEG before saving it in the workspace. A report can retain up to three images. The image bytes are part of JSON backup files.

Browser storage is not a secure vault. It is not encrypted by HEILOS InfraWeave, and anyone who can access the same browser profile may be able to view its records. Browser data clearing, profile reset, or storage eviction can remove local information. Export regular backups and do not enter sensitive personal information.

The optional location feature is invoked only after a user presses the location button and the browser requests permission. The application does not geocode the coordinates or send them to a remote service.

The PWA service worker caches only the application shell files. It does not cache user report content or upload it.
