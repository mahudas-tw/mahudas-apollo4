/**
 * 將 koa 請求轉交給 Apollo Server 執行的 middleware
 * 把 ctx 的 method、headers、querystring、body 組成 HTTPGraphQLRequest，並將執行結果寫回 ctx
 */
const { HeaderMap } = require('@apollo/server');

module.exports = (server, context) => {
  const fn = async (ctx) => {
    const ctxheaders = new HeaderMap();
    Object.entries(ctx.headers).forEach(([k, v]) => {
      ctxheaders.set(k, v);
    });
    const httpGraphQLRequest = {
      method: ctx.method.toUpperCase(),
      headers: ctxheaders,
      search: ctx.search,
      body: ctx.request.body,
    };

    let ctxExtends = {};
    if (context) ctxExtends = await context(ctx);
    Object.keys(ctxExtends).forEach((exname) => {
      ctx[exname] = ctxExtends[exname];
    });

    const { body, headers, status } = await server.executeHTTPGraphQLRequest({
      httpGraphQLRequest,
      context: () => ctx,
    });
    headers.forEach((v, k) => {
      ctx.set(k, v);
    });
    ctx.status = status || 200;

    ctx.body = body.string;
  };
  return fn;
};
