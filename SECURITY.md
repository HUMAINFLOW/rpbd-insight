# Security policy

## Supported versions

| Version | Supported |
|---|---|
| 1.0.x | yes |
| earlier | no |

## Reporting a vulnerability

Please do **not** report security vulnerabilities in public issues.

Use the private vulnerability reporting of the GitHub repository (tab “Security” → “Report a vulnerability”) once the repository is available. Please describe the issue, the affected version and the steps to reproduce, using synthetic data only.

You can expect an acknowledgement within 14 days. Fixes are released as new versions; the changelog names security fixes as such once a fix is available.

## Scope

RPBD INSIGHT is a static, client-side application. Relevant reports include, for example:

- any way to make the application send data over the network or store data persistently in the browser;
- bypasses of the Content Security Policy;
- ways in which an imported file (CSV, XLSX, project file) executes code, exhausts resources beyond the documented limits or corrupts the workspace;
- ways to obtain values from protected outputs that the privacy filter should have suppressed (please include a synthetic example).

The security of the web server that hosts the application, and the operator's legal notice and privacy notice, are outside the scope of this repository; see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the recommended configuration.
