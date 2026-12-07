# Security

This community plugin reads usage measurements from the current DSH session
store. Session access is checked through DSH remote access before and after a
read. Browser replies contain the measurements and session identifiers needed
by the statistics page; prompts, responses, credentials and raw host errors are not
included. Manual prices are stored in DSH storage. UI preferences use browser
storage. The plugin makes no external network requests of its own.

Only DSH 0.2.2-rc.5 is currently tested. Use DSH's own authentication and access
controls when exposing a profile to other people.

To report a vulnerability privately, use the maintainer's
[GitHub profile](https://github.com/gooosie) to find a private contact, or GitHub
private vulnerability reporting if it has been enabled on the repository. Do
not post credentials, private session data or exploit details in a public issue.
