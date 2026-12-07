# @mahudas/apollo4
這是在 Mahudas 上掛載 Apollo GraphQL Server 的 plugin。  
套件名稱沿用 `apollo4`，從 `v0.2.0` 起底層改用 Apollo Server v5。

## Dependencies
+ Node.js >= 22.18.0
+ mahudas^0.3.0
+ @apollo/server^5.5.4
+ graphql^16.11.0
+ @graphql-tools/load-files^8.0.10
+ @graphql-tools/merge^10.0.10
+ dataloader^2.2.3

## 從 0.1.x 升級到 0.2.0
0.2.0 修補了相依套件的安全性漏洞，並升級多個核心套件的 major 版本，其中包含 breaking change。升級前請逐項確認：

### Node.js 版本
最低支援版本改為 **Node.js 22.18.0**（`engines.node: ">=22.18.0"`），這是 `@graphql-tools/merge@10`、`@graphql-tools/load-files@8` 的要求。

### mahudas 0.3.x
本 plugin 需要搭配 `mahudas@^0.3.0`（koa 3、`@koa/router` 15）。應用程式本身的升級注意事項請參考 [mahudas 的 README](https://www.npmjs.com/package/mahudas)。

### `path` 的語法
`apollo4.path` 會直接註冊到 `app.router`，因此必須符合 path-to-regexp 8 的語法。**舊語法會在服務啟動時拋出錯誤**（錯誤訊息包含 `pathToRegexpError`）。

用途 | 舊寫法 | 新寫法
--- | --- | ---
比對其後任意路徑 | `/gql/(.*)` | `/gql/{*rest}`
可省略的參數 | `/gql/:id?` | `/gql{/:id}`

一般的固定路徑（例如 `/gql`）不受影響。

### Apollo Server 4 → 5
`apollo4.options` 會直接傳給 `new ApolloServer()`。如果有自訂 `plugins` 或其他 Apollo 選項，請參考官方的 [Migrating to Apollo Server 5](https://www.apollographql.com/docs/apollo-server/migration) 確認相容性。  
其中一個可以觀察到的差異：變數型別錯誤（variable coercion error）的 HTTP 狀態碼由 200 改為 400。

## 使用
### Standalone
```console
npm i
npm run mahudas
```

### As a plugin
如同一般的plugin，透過npm安裝之後，在Application的`plugin.env.js`裡設定啟用。  
```console
npm i @mahudas/apollo4 -s
```
```js
// config/plugin.deafult.js
module.exports = {
  apollo4: {
    enable: true,
    package: '@mahudas/apollo4',
  },
}
```

## 設定
從`v0.1.0`版本開始，`config.apollo4`接受可以使用Array來啟動多個路徑的Apollo。  
設定參數相同，只是可以使用Array設定。

```js
// config/config.default.js
module.exports = {
  apollo4: {
    path: '/gql',
    typeDefsDir: 'app/gql/typedef',
    resolversDir: 'app/gql/resolver',
    options: {
      typeDefs,
      resolvers,
      schema,
    },
  },
}
```
參數 | 說明
--- | ---
path | gql呼叫的path
typeDefsDir | 定義typedef檔案的目錄
resolversDir | 定義resolver檔案的目錄
options.typeDefs | 已經寫好的typedefs，如果此參數有值，會忽略typeDefsDir
options.resolvers | 已經寫好的resolvers，如果此參數有值，會忽略resolversDir
schema | 已經合併的schema，很少被使用，如果此參數有值，會忽略typedefs跟resolvers的設定

## 對於Mahudas context的擴充
@mahudas/apollo4 對context進行了擴充：
## ctx.gql.useDataLoader(name:String, fn: Function):DataLoader
`@mahudas/apollo4`預設會自動啟用一個plugin，用來在ctx階段時存取多個resolvers之間共用的DataLoader。  
DataLoader是以名稱為key值，如果name不存在，就會新增一個DataLoader，若是name已經存在，就會返回相對應的DataLoader。  

```js
// some_resolver.js
module.exports = {
  Query: {
    me: async (rootValue, args, ctx) => {  
      // 這邊會以users這個名稱為依據來取得DataLoader
      const userDataLoader = ctx.gql.useDataLoader('users', async(user_ids) => {
        // ... do somthing
        return returnData;
      });
      const me = await userDataLoader.load(myid);
      return me;
    },
  }
}
```

### ctx.gql.parseInfo(info:Object, deepPath:Sring|[String]):[String]
parseInfo是用來解析query裡的fields，以方便開發者用來判斷要如何處理回傳資料。  
其中，info參數為resolver接收到的第四個參數。  
deepPath是一個String或String陣列，表示要往子層級尋找的深度。  
例如有一個typedef如下:
```js
type User {
  email: String
  friends: Friend
}

type Friend {
  email: String
  gender: String
}
```

如果我們想知道這次User的query是否有查詢User.Friend之下的gender欄位：
```js
// some_resolver.js
module.exports = {
  Query: {
    test: async (rootValue, args, ctx, info) => { 
      const fs = ctx.gql.parseInfo(info, ['friends']);
      console.log(fs); // ['email', 'gender'] 則表示兩個欄位都被選擇了
      return {};
    },
  }
}
```

### DataLoader
基本上只是讓開發者可以快速使用 `DataLoader` 。  
DataLoader是用來當有類似query情況的話，用來減少資料庫多次query負擔的工具，在GraphQL的使用上算是常見，因此將它加入到context裡以方便使用。  
DataLoder的使用方式可以參考 [這裡](https://github.com/graphql/dataloader) 。  
```js
const dataloader = new ctx.gql.DataLoader(async(id)=> {
  // ... do something
  return result;
});
const idResult = await dataloader.load(userid);
```

## 透過config.env.js擴充Apollo的ctx
除了使用Mahudas本身的extends來擴充context以外，Apollo本身也有一個設定可以擴充context，這個設定可以透過config.env.js裡的`apollo4.options`來達成。  

以下範例可以讓開發者在 resolver 裡的 ctx 直接取得 `ctx.dataloaders` 這個空物件。
```js
// config.env.js
module.exports = {
  apollo4: {
    // ...
    options: {
      // 接收Mahudas的ctx為參數
      // "只需"回傳需要擴充的Object就好，回傳型別必須是Object
      context: async (ctx) => {
        const toExt = {
          dataloaders: {},
        };
        return toExt;
      },
    },
  },
}
```