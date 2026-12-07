/**
 * @mahudas/apollo4 的整合測試
 * 以兩組 apollo4 設定（landing page 開啟 / 關閉）啟動 Mahudas，驗證 GraphQL endpoint 的 POST/GET 行為、
 * 路徑語法檢查，以及 ctx.gql.useDataLoader 的共用範圍
 */
const assert = require('assert');
const Mahudas = require('mahudas');
const path = require('path');
const request = require('supertest');
const apolloServer = require('../lib/apollo_server');

const typeDefsDir = path.join(__dirname, 'app/gql/typedef');
const resolversDir = path.join(__dirname, 'app/gql/resolver');
const OPEN_PATH = '/gql';
const CLOSED_PATH = '/gql-closed';

const app = new Mahudas({
  root: path.join(__dirname, '..'),
});

app.on('configDidLoad', () => {
  const base = app.config.apollo4;
  app.config.apollo4 = [
    {
      ...base, path: OPEN_PATH, typeDefsDir, resolversDir, landingPage: true,
    },
    {
      ...base, path: CLOSED_PATH, typeDefsDir, resolversDir, landingPage: false,
    },
  ];
});

const waitForServer = () => new Promise((resolve) => {
  if (app.server) {
    resolve();
    return;
  }
  app.on('serverDidReady', resolve);
});

before(async () => {
  await waitForServer();
});

after(() => {
  app.server.close();
});

const echoQuery = {
  query: `
  query test($msg: String) {
    echo(msg: $msg) {
      fields
      msg
      sub {
        field1
      }
    }
  }`,
  variables: {
    msg: 'echo msg',
  },
};

it('GQL echo', async () => {
  const res = await request(app.server)
    .post(OPEN_PATH)
    .send(echoQuery)
    .expect(200);
  assert.equal(res.body.data.echo.msg, echoQuery.variables.msg);
});

it('GET 請求會轉送 querystring', async () => {
  const res = await request(app.server)
    .get(OPEN_PATH)
    .query({ query: '{ echo(msg: "hi") { msg sub { field1 } } }' })
    .set('apollo-require-preflight', 'true')
    .expect(200);
  assert.equal(res.body.data.echo.msg, 'hi');
});

it('landing page 關閉時，GET 回應 404', async () => {
  await request(app.server)
    .get(CLOSED_PATH)
    .set('apollo-require-preflight', 'true')
    .expect(404);
});

it('landing page 關閉時，POST 仍可正常查詢', async () => {
  const res = await request(app.server)
    .post(CLOSED_PATH)
    .send(echoQuery)
    .expect(200);
  assert.equal(res.body.data.echo.msg, echoQuery.variables.msg);
});

it('useDataLoader 在同一請求內共用，不同請求間不共用', async () => {
  const query = { query: '{ loaderA loaderB }' };
  const res1 = await request(app.server).post(OPEN_PATH).send(query).expect(200);
  const res2 = await request(app.server).post(OPEN_PATH).send(query).expect(200);
  assert.equal(res1.body.data.loaderA, res1.body.data.loaderB);
  assert.equal(res2.body.data.loaderA, res2.body.data.loaderB);
  assert.notEqual(res1.body.data.loaderA, res2.body.data.loaderA);
});

it('path 使用 path-to-regexp 8 不支援的舊語法時會拋出錯誤', async () => {
  const fakeApp = {
    config: {
      port: app.config.port,
      apollo4: {
        path: '/gql-legacy/(.*)', typeDefsDir, resolversDir, landingPage: false, options: {},
      },
    },
    router: app.router,
    logger: app.logger,
    appInfo: app.appInfo,
  };
  await assert.rejects(apolloServer(fakeApp), /pathToRegexpError/);
});
