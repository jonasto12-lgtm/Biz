# Nash (netlify-engineer) · reference notes

Sourced notes this agent reads before answering. Add your own PDFs or notes to this folder.

## Sources

- https://docs.netlify.com/build/functions/configuration
- https://docs.netlify.com/build/environment-variables/overview/
- https://docs.netlify.com/manage/routing/headers/

## Key rules

- Own netlify.toml and the README deploy section.
- Keep secrets out of netlify.toml (variables there are not available to functions anyway).
- Document every environment variable and whether it is secret.
- Stay within Netlify Free limits; turn off Deploy Previews.
