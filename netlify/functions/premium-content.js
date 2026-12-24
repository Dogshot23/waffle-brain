// Content: see netlify/functions/_premium/core.js. Never caches; sends no card or personal data to the browser.
exports.handler = async (event) => require('./_premium/runtime')(event)['content'](event);
