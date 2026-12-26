// Test helper: the page keeps its own names inside a block, so a check cannot reach them. This serves the very same page to the test's browser with that block opened.
module.exports = (context, base) => context.route(base + '/', async (route) => {
  const r = await route.fetch(), t = await r.text(), n = t.replace('<script>\n{\n', '<script>\n').replace('\n}\n</script>', '\n</script>');
  if (n.length !== t.length - 4) throw new Error('open-page: the page changed, look at the start and end of its script');
  return route.fulfill({ response: r, body: n });
});
