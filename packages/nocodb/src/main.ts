import cors from 'cors';
import express from 'express';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

const server = express();
server.enable('trust proxy');
server.disable('etag');
server.disable('x-powered-by');
server.use(
  cors({
    exposedHeaders:
      'xc-db-response, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-RateLimit-Policy, Retry-After',
  }),
);

server.set('view engine', 'ejs');

async function bootstrap() {
logger.debug('>>> Entering bootstrap()');
  const httpServer = server.listen(process.env.PORT || 8080, async () => {
    server.use(await Noco.init({}, httpServer, server));
  });
logger.debug('<<< Exiting bootstrap()');
}

bootstrap();
