# Example: how to check

`grep -rnoE 'https?://[^ )>"]+' docs knowledge public` then `curl -s -o /dev/null -w '%{http_code}' -L <url>` for each.
