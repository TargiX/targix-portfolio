# Website traffic

Self-hosted Umami: https://stats.phosphene.cc. Website: Portfolio; ID `d5c467d0-0a57-434c-b6aa-87e90ce8c52f`.

Production hostname: `ilyamoskovkin.com`. No analytics token is needed in application environment variables. Only pageviews are sent. Every page of the site is counted under its own path, from the list in `public/traffic.js`; any other path becomes `/other`. A new page or case study must be added to that list, and the check fails until it is. Titles are fixed product names, referrers contain origins only, and URL queries/fragments are omitted. No identities, form values, wallet addresses, chat content, custom events, replay, or performance capture. DNT/GPC, recovery links, localhost and preview hosts prevent tracking.

PostHog client and server sending paths have been removed. Existing history in the Websites PostHog project (572099) is retained; unused ingestion tokens are not revoked because other clients may share them. Historical events are not imported into Umami. Contact delivery behavior is unchanged; former contact-form analytics are not collected.

`pnpm check` runs the privacy checks (`node --test tests/umami-traffic.check.mjs`) before the build. After deployment verify a tagged production browser pageview appears in Umami and no PostHog request is sent. Remove the traffic loader and redeploy to disable.
