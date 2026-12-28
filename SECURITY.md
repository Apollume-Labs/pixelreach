# Security

Pixelreach runs in the browser and sends nothing to a server. The parts that read data from others are
opening a file and opening a link. Both go through the checks in `src/core/schema.ts`.

Please report a problem in private with "Report a vulnerability" on the repository's Security tab, or by
email to contact@apollume.com. Don't open a public issue for it.
