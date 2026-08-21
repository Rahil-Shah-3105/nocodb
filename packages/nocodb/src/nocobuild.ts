import { NestFactory } from '@nestjs/core';
import express from 'express';
const logger = new Logger('CacheMgr');
import { AppModule } from '~/app.module';

export default async function (app) {
logger.debug(`>>> Entering function(app=${app})`);
  if (!app) app = express();
  const nestApp = await NestFactory.create(AppModule);
logger.debug(`function(app=${app}): nestApp → ${nestApp}`);
  await nestApp.init();

  const dashboardPath = process.env.NC_DASHBOARD_URL ?? '/';
logger.debug(`function(app=${app}): dashboardPath → ${dashboardPath}`);
  if (dashboardPath !== '/') {
    app.get('/', (_req, res) => res.redirect(dashboardPath));
  }
  app.use(nestApp.getHttpAdapter().getInstance());

logger.debug(`<<< Exiting function(app=${app})`);
  return { app, nestApp };
}
