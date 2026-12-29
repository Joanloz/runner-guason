#!/bin/sh
# Une los trozos de src/ en index.html (la app es un único archivo).
cd "$(dirname "$0")"
cat src/head.html src/css-old.css src/css-new.css src/css-tail.css src/body.html \
    src/js1-core.js src/js2-engine.js src/js3-render.js src/js4-forms.js src/js4b-activities.js src/js4c-insights.js src/js4d-coach.js src/js4e-day.js src/js4f-coros.js src/js5-admin.js src/js6-app.js > index.html
wc -c index.html
