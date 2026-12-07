/**
 * 測試用 resolver：回傳 ctx.gql.useDataLoader 取得之 DataLoader 的識別編號
 * 同一個 DataLoader 實例會得到相同編號，用來驗證同一請求內共用、不同請求間不共用
 */
const loaderIds = new WeakMap();
let nextId = 1;

const getLoaderId = (ctx) => {
  const loader = ctx.gql.useDataLoader('users', async (keys) => keys);
  if (!loaderIds.has(loader)) {
    loaderIds.set(loader, nextId);
    nextId += 1;
  }
  return loaderIds.get(loader);
};

const resolvers = {
  Query: {
    loaderA: async (root, args, ctx) => getLoaderId(ctx),
    loaderB: async (root, args, ctx) => getLoaderId(ctx),
  },
};

module.exports = resolvers;
